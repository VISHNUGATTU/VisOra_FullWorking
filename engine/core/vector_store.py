"""
VisOra Sub-Millisecond Vector Storage & Biometric Identification Engine (v3.0).
Backed by FAISS IndexFlatIP (exact cosine similarity over L2-normalized 512D embeddings) with:
  - Native faiss.IDSelectorBatch filtered search (O(section_size) instead of full-campus scan)
  - Multi-template gallery per student (up to K poses/lighting conditions with per-student score aggregation)
  - Vectorized batch search (search_batch) & atomic batch enrollment (add_batch)
  - Open-set rejection with Top-1 vs Top-2 margin telemetry
  - Model-space fingerprinting to guard against cross-model vector drift
  - 100% seamless loading of legacy v2 faiss_index.bin + metadata.json files
"""

import json
import os
import threading
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

import faiss
import numpy as np

from engine.core.config import config


class VectorStore:
    """Thread-safe, multi-template FAISS cosine similarity identity store."""

    SCHEMA_VERSION = 3

    def __init__(
        self,
        index_path: Optional[Path] = None,
        metadata_path: Optional[Path] = None,
        dim: Optional[int] = None,
    ):
        self.lock = threading.RLock()
        self.dim = dim or config.EMBEDDING_DIM
        self.index_path = Path(index_path) if index_path else config.INDEX_PATH
        self.metadata_path = Path(metadata_path) if metadata_path else config.METADATA_PATH

        self.index: faiss.IndexFlatIP = faiss.IndexFlatIP(self.dim)
        self.metadata: List[Dict] = []
        self.index_model_fingerprint: str = config.model_fingerprint

        # Inverted lookup tables for O(1) department / year / section filtering
        self._by_branch: Dict[str, Set[int]] = defaultdict(set)
        self._by_section: Dict[str, Set[int]] = defaultdict(set)
        self._by_year: Dict[int, Set[int]] = defaultdict(set)
        self._by_student_id: Dict[str, List[int]] = defaultdict(list)
        self._by_rollno: Dict[str, List[int]] = defaultdict(list)

        self._load_or_initialize()

    @staticmethod
    def _normalize_matrix(mat: np.ndarray) -> np.ndarray:
        arr = np.asarray(mat, dtype=np.float32)
        if arr.ndim == 1:
            arr = arr.reshape(1, -1)
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        norms = np.where(norms > 1e-12, norms, 1.0)
        return np.ascontiguousarray(arr / norms, dtype=np.float32)

    def _rebuild_lookup_tables(self):
        """Rebuilds inverted index maps from self.metadata (caller must hold self.lock)."""
        self._by_branch.clear()
        self._by_section.clear()
        self._by_year.clear()
        self._by_student_id.clear()
        self._by_rollno.clear()

        for row_idx, meta in enumerate(self.metadata):
            branch = str(meta.get("branch", "")).strip().upper()
            section = str(meta.get("section", "")).strip().upper()
            sid = str(meta.get("student_id", ""))
            roll = str(meta.get("rollno", "")).strip().upper()
            year = meta.get("year")

            if branch:
                self._by_branch[branch].add(row_idx)
            if section:
                self._by_section[section].add(row_idx)
            if year is not None and str(year).strip() != "":
                try:
                    self._by_year[int(year)].add(row_idx)
                except (ValueError, TypeError):
                    pass
            if sid:
                self._by_student_id[sid].append(row_idx)
            if roll:
                self._by_rollno[roll].append(row_idx)

    def _load_or_initialize(self):
        with self.lock:
            if self.index_path.exists() and self.metadata_path.exists():
                try:
                    print(f"[*] Loading FAISS index from {self.index_path}...")
                    loaded_index = faiss.read_index(str(self.index_path))
                    with open(self.metadata_path, "r", encoding="utf-8") as f:
                        raw_meta = json.load(f)

                    if isinstance(raw_meta, dict) and "records" in raw_meta:
                        records = raw_meta["records"]
                        self.index_model_fingerprint = raw_meta.get(
                            "model_fingerprint", "buffalo_s:w600k_mbf.onnx:512d"
                        )
                    elif isinstance(raw_meta, list):
                        # Seamless migration from VisOra v2.0 flat list metadata
                        records = raw_meta
                        self.index_model_fingerprint = "buffalo_s:w600k_mbf.onnx:512d"
                    else:
                        raise ValueError("Unrecognized metadata.json schema")

                    if loaded_index.ntotal != len(records):
                        min_len = min(loaded_index.ntotal, len(records))
                        print(
                            f"[!] FAISS count mismatch (index={loaded_index.ntotal}, meta={len(records)}); "
                            f"reconciling to {min_len} records."
                        )
                        rebuilt = faiss.IndexFlatIP(self.dim)
                        if min_len > 0:
                            vecs = np.vstack([loaded_index.reconstruct(i) for i in range(min_len)]).astype(np.float32)
                            rebuilt.add(self._normalize_matrix(vecs))
                        loaded_index = rebuilt
                        records = records[:min_len]

                    self.index = loaded_index
                    self.metadata = records
                    self._rebuild_lookup_tables()

                    compat = self.index_model_fingerprint == config.model_fingerprint
                    unique_students = len(self._by_student_id)
                    print(
                        f"[+] Loaded FAISS index: {self.index.ntotal} vectors across {unique_students} unique students "
                        f"(fingerprint={self.index_model_fingerprint}, compatible={compat})."
                    )
                    if not compat:
                        print(
                            f"[!] WARNING: Active model '{config.model_fingerprint}' differs from stored index "
                            f"'{self.index_model_fingerprint}'. Re-sync student portraits for optimal accuracy."
                        )
                    return
                except Exception as e:
                    print(f"[!] Error loading existing index ({e}), initializing fresh index.")

            self.index = faiss.IndexFlatIP(self.dim)
            self.metadata = []
            self.index_model_fingerprint = config.model_fingerprint
            self._rebuild_lookup_tables()
            print(f"[+] Initialized fresh FAISS IndexFlatIP (dim={self.dim}).")

    def save(self):
        """Atomically persist FAISS binary index and structured v3 JSON metadata to disk."""
        with self.lock:
            self.index_path.parent.mkdir(parents=True, exist_ok=True)
            tmp_index = Path(f"{self.index_path}.tmp")
            tmp_meta = Path(f"{self.metadata_path}.tmp")

            payload = {
                "schema_version": self.SCHEMA_VERSION,
                "model_fingerprint": self.index_model_fingerprint,
                "total_vectors": int(self.index.ntotal),
                "unique_students": len(self._by_student_id),
                "records": self.metadata,
            }

            faiss.write_index(self.index, str(tmp_index))
            with open(tmp_meta, "w", encoding="utf-8") as f:
                json.dump(payload, f, indent=2)

            os.replace(tmp_index, self.index_path)
            os.replace(tmp_meta, self.metadata_path)

    def _compact_index_excluding(self, exclude_indices: Set[int]):
        """Rebuilds flat index excluding given row indices (caller holds self.lock)."""
        kept_vectors = []
        kept_meta = []
        for i in range(self.index.ntotal):
            if i not in exclude_indices:
                kept_vectors.append(self.index.reconstruct(i))
                kept_meta.append(self.metadata[i])

        new_index = faiss.IndexFlatIP(self.dim)
        if kept_vectors:
            new_index.add(np.ascontiguousarray(np.vstack(kept_vectors), dtype=np.float32))
        self.index = new_index
        self.metadata = kept_meta
        self._rebuild_lookup_tables()

    def add_or_update_student(
        self,
        student_id: str,
        rollno: str,
        embedding: np.ndarray,
        extra_meta: Optional[Dict] = None,
        append_template: bool = False,
        persist: bool = True,
    ) -> Dict:
        """
        Enrolls or updates a student's 512D embedding.
        - append_template=False: replaces existing template(s) for this student (clean single-source sync).
        - append_template=True: adds an additional pose/lighting template (up to MAX_TEMPLATES_PER_STUDENT)
          while keeping prior templates for stronger multi-angle recall.
        """
        normalized_emb = self._normalize_matrix(embedding)
        sid_str = str(student_id)
        roll_upper = str(rollno).strip().upper()
        extra = extra_meta or {}

        meta_entry = {
            "student_id": sid_str,
            "rollno": roll_upper,
            "name": extra.get("name", ""),
            "branch": extra.get("branch", ""),
            "year": extra.get("year", None),
            "section": extra.get("section", ""),
            "enrolled_at": extra.get("enrolled_at", ""),
            "quality_score": extra.get("quality_score", None),
            "template_index": 0,
        }

        with self.lock:
            if self.index.ntotal == 0:
                self.index_model_fingerprint = config.model_fingerprint

            existing_rows = set(self._by_student_id.get(sid_str, [])) | set(self._by_rollno.get(roll_upper, []))

            if existing_rows and not append_template:
                self._compact_index_excluding(existing_rows)
            elif existing_rows and append_template:
                # Cap templates per student by evicting the oldest if limit reached
                sorted_rows = sorted(existing_rows)
                if len(sorted_rows) >= config.MAX_TEMPLATES_PER_STUDENT:
                    to_evict = set(sorted_rows[: len(sorted_rows) - config.MAX_TEMPLATES_PER_STUDENT + 1])
                    self._compact_index_excluding(to_evict)
                    existing_rows = set(self._by_student_id.get(sid_str, []))
                meta_entry["template_index"] = len(existing_rows)

            row_idx = self.index.ntotal
            self.index.add(normalized_emb)
            self.metadata.append(meta_entry)

            # Incremental O(1) inverted-index update
            if meta_entry["branch"]:
                self._by_branch[str(meta_entry["branch"]).strip().upper()].add(row_idx)
            if meta_entry["section"]:
                self._by_section[str(meta_entry["section"]).strip().upper()].add(row_idx)
            if meta_entry["year"] is not None and str(meta_entry["year"]).strip() != "":
                try:
                    self._by_year[int(meta_entry["year"])].add(row_idx)
                except (ValueError, TypeError):
                    pass
            self._by_student_id[sid_str].append(row_idx)
            self._by_rollno[roll_upper].append(row_idx)

        if persist:
            self.save()
        return meta_entry

    def add_batch(self, records: List[Dict]) -> int:
        """
        High-throughput atomic batch enrollment: adds many students with a single disk flush.
        Each item in records: {student_id, rollno, embedding, extra_meta, append_template?}.
        """
        count = 0
        with self.lock:
            for rec in records:
                self.add_or_update_student(
                    student_id=rec["student_id"],
                    rollno=rec["rollno"],
                    embedding=rec["embedding"],
                    extra_meta=rec.get("extra_meta"),
                    append_template=rec.get("append_template", False),
                    persist=False,
                )
                count += 1
        if count > 0:
            self.save()
        return count

    def _resolve_filter_ids(self, filter_criteria: Optional[Dict]) -> Optional[np.ndarray]:
        """Returns sorted int64 array of matching FAISS row indices, or None if unfiltered."""
        if not filter_criteria:
            return None

        sets: List[Set[int]] = []
        branch = filter_criteria.get("branch")
        section = filter_criteria.get("section")
        year = filter_criteria.get("year")

        if branch and str(branch).strip():
            sets.append(self._by_branch.get(str(branch).strip().upper(), set()))
        if section and str(section).strip():
            sets.append(self._by_section.get(str(section).strip().upper(), set()))
        if year is not None and str(year).strip() != "":
            try:
                sets.append(self._by_year.get(int(year), set()))
            except (ValueError, TypeError):
                pass

        if not sets:
            return None

        matched_ids = set.intersection(*sets)
        if not matched_ids:
            return np.empty((0,), dtype=np.int64)
        return np.array(sorted(matched_ids), dtype=np.int64)

    def search_batch(
        self,
        query_embeddings: np.ndarray,
        top_k: int = 1,
        threshold: Optional[float] = None,
        filter_criteria: Optional[Dict] = None,
        verbose: bool = False,
    ) -> List[Dict]:
        """
        Vectorized sub-millisecond 1:N search for a batch of M face embeddings.
        Uses native FAISS IDSelectorBatch when branch/year/section filters are provided,
        and aggregates multi-template hits per unique student for accurate Top-1 vs Top-2 margin.
        """
        if threshold is None:
            threshold = config.COSINE_THRESHOLD

        normalized_q = self._normalize_matrix(query_embeddings)
        n_queries = normalized_q.shape[0]
        if n_queries == 0:
            return []

        with self.lock:
            if self.index.ntotal == 0 or len(self.metadata) == 0:
                return [
                    {
                        "identified": False,
                        "similarity": 0.0,
                        "margin": 0.0,
                        "student_id": None,
                        "rollno": None,
                        "name": "Unknown",
                        "message": "Vector store is empty. No students enrolled yet.",
                    }
                    for _ in range(n_queries)
                ]

            allowed_ids = self._resolve_filter_ids(filter_criteria)
            if allowed_ids is not None and allowed_ids.size == 0:
                return [
                    {
                        "identified": False,
                        "similarity": 0.0,
                        "margin": 0.0,
                        "student_id": None,
                        "rollno": None,
                        "name": "Unknown",
                    }
                    for _ in range(n_queries)
                ]

            # Search enough slots to cover multi-template students and obtain clean Top-2 distinct identities
            pool_size = int(allowed_ids.size) if allowed_ids is not None else int(self.index.ntotal)
            k = min(pool_size, max(top_k * config.MAX_TEMPLATES_PER_STUDENT, 12))

            if allowed_ids is not None:
                try:
                    params = faiss.SearchParameters(sel=faiss.IDSelectorBatch(allowed_ids))
                    distances, indices = self.index.search(normalized_q, k, params=params)
                except Exception:
                    # Fallback for older FAISS builds without SearchParameters on FlatIP
                    sub_vecs = np.vstack([self.index.reconstruct(int(i)) for i in allowed_ids]).astype(np.float32)
                    sims = normalized_q @ sub_vecs.T
                    top_local = np.argsort(-sims, axis=1)[:, :k]
                    distances = np.take_along_axis(sims, top_local, axis=1)
                    indices = allowed_ids[top_local]
            else:
                distances, indices = self.index.search(normalized_q, k)

            results: List[Dict] = []
            for q_idx in range(n_queries):
                # Aggregate best similarity per unique student across all their enrolled templates
                per_student: Dict[str, Tuple[float, Dict]] = {}
                for sim_val, row_id in zip(distances[q_idx], indices[q_idx]):
                    if row_id < 0 or row_id >= len(self.metadata):
                        continue
                    meta = self.metadata[int(row_id)]
                    key = meta.get("student_id") or meta.get("rollno") or str(row_id)
                    sim_f = float(sim_val)
                    if key not in per_student or sim_f > per_student[key][0]:
                        per_student[key] = (sim_f, dict(meta))

                if not per_student:
                    results.append({
                        "identified": False,
                        "similarity": 0.0,
                        "margin": 0.0,
                        "student_id": None,
                        "rollno": None,
                        "name": "Unknown",
                    })
                    continue

                ranked = sorted(per_student.values(), key=lambda x: x[0], reverse=True)
                best_sim, best_meta = ranked[0]
                second_sim = ranked[1][0] if len(ranked) > 1 else 0.0
                margin = round(best_sim - second_sim, 4)

                # Cohort Z-Score Calibration (S-Norm style relative distinctiveness vs non-matching peers)
                cohort_sims = [r[0] for r in ranked[1:]]
                if len(cohort_sims) >= 2:
                    c_mean = float(np.mean(cohort_sims))
                    c_std = max(0.05, float(np.std(cohort_sims)))
                    cohort_zscore = round((best_sim - c_mean) / c_std, 2)
                else:
                    cohort_zscore = round(margin / 0.10, 2)

                # Open-set safety: if score is barely above threshold AND almost tied with runner-up, reject ambiguity
                ambiguous = (
                    len(ranked) > 1
                    and best_sim < (threshold + 0.08)
                    and margin < config.OPEN_SET_MARGIN
                )
                is_match = bool(best_sim >= threshold and not ambiguous)

                if verbose:
                    print(
                        f"[*] FAISS Search -> Top: {best_meta.get('rollno')} ({best_meta.get('name')}) | "
                        f"sim={best_sim:.4f} | margin={margin:.4f} | z={cohort_zscore:.2f} | thr={threshold} | match={is_match}"
                    )

                if is_match:
                    results.append({
                        "identified": True,
                        "similarity": round(best_sim, 4),
                        "margin": margin,
                        "cohort_zscore": cohort_zscore,
                        "student_id": best_meta.get("student_id"),
                        "rollno": best_meta.get("rollno"),
                        "name": best_meta.get("name"),
                        "branch": best_meta.get("branch"),
                        "year": best_meta.get("year"),
                        "section": best_meta.get("section"),
                    })
                else:
                    results.append({
                        "identified": False,
                        "similarity": round(best_sim, 4),
                        "margin": margin,
                        "cohort_zscore": cohort_zscore,
                        "student_id": None,
                        "rollno": None,
                        "name": "Unknown",
                        "candidate_rollno": best_meta.get("rollno"),
                        "candidate_name": best_meta.get("name"),
                        "candidate_similarity": round(best_sim, 4),
                        "ambiguous_match": ambiguous,
                    })

        return results

    def search_face(
        self,
        query_embedding: np.ndarray,
        top_k: int = 1,
        threshold: Optional[float] = None,
        filter_criteria: Optional[Dict] = None,
        verbose: bool = False,
    ) -> Dict:
        """Single-face 1:N identification convenience wrapper around search_batch."""
        return self.search_batch(
            query_embeddings=query_embedding,
            top_k=top_k,
            threshold=threshold,
            filter_criteria=filter_criteria,
            verbose=verbose,
        )[0]

    def verify_student(
        self,
        query_embedding: np.ndarray,
        student_id: Optional[str] = None,
        rollno: Optional[str] = None,
        threshold: Optional[float] = None,
    ) -> Dict:
        """
        True 1:1 biometric verification directly against ALL enrolled templates of the target student.
        Takes the maximum cosine similarity across templates (multi-pose robust).
        """
        if threshold is None:
            threshold = config.COSINE_THRESHOLD

        q_vec = self._normalize_matrix(query_embedding)[0]
        target_sid = str(student_id) if student_id else None
        target_roll = rollno.strip().upper() if rollno else None

        with self.lock:
            row_indices: List[int] = []
            if target_sid and target_sid in self._by_student_id:
                row_indices = list(self._by_student_id[target_sid])
            elif target_roll and target_roll in self._by_rollno:
                row_indices = list(self._by_rollno[target_roll])

            if not row_indices:
                return {
                    "verified": False,
                    "similarity": 0.0,
                    "threshold": threshold,
                    "student_id": None,
                    "rollno": None,
                    "name": None,
                }

            best_sim = -1.0
            target_meta = dict(self.metadata[row_indices[0]])
            for idx in row_indices:
                if idx < self.index.ntotal:
                    stored_vec = self.index.reconstruct(idx).astype(np.float32)
                    s_norm = np.linalg.norm(stored_vec)
                    if s_norm > 1e-12:
                        stored_vec = stored_vec / s_norm
                    sim = float(np.dot(q_vec, stored_vec))
                    if sim > best_sim:
                        best_sim = sim

        is_match = best_sim >= threshold
        return {
            "verified": is_match,
            "similarity": round(max(0.0, best_sim), 4),
            "threshold": threshold,
            "student_id": target_meta.get("student_id") if is_match else None,
            "rollno": target_meta.get("rollno") if is_match else None,
            "name": target_meta.get("name") if is_match else None,
        }

    def remove_student(self, student_id: str) -> bool:
        """Removes all templates belonging to student_id from FAISS and persists."""
        sid_str = str(student_id)
        with self.lock:
            rows = set(self._by_student_id.get(sid_str, []))
            if not rows:
                return False
            self._compact_index_excluding(rows)

        self.save()
        return True

    def get_stats(self) -> Dict:
        """Returns vector store statistics and model-space compatibility diagnostics."""
        with self.lock:
            total = int(self.index.ntotal) if self.index is not None else 0
            unique = len(self._by_student_id)
            return {
                "total_enrolled": total,
                "unique_students": unique,
                "dimension": self.dim,
                "index_path": str(self.index_path),
                "is_empty": total == 0,
                "model_fingerprint": self.index_model_fingerprint,
                "active_model_fingerprint": config.model_fingerprint,
                "fingerprint_compatible": (total == 0 or self.index_model_fingerprint == config.model_fingerprint),
                "branches_indexed": sorted(self._by_branch.keys()),
            }


vector_store = VectorStore()
