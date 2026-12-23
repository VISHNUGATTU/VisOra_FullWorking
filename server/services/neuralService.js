import dotenv from "dotenv";
dotenv.config();

const NEURAL_ENGINE_URL =
  process.env.NEURAL_ENGINE_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://visora-engine.onrender.com"
    : "http://localhost:8000");

/**
 * Resilient HTTP bridge between the Node.js Express core server and
 * the VisOra Neural Identity Engine v3.0 (FastAPI + Direct ONNX + FAISS).
 */
class NeuralService {
  constructor() {
    this.baseUrl = NEURAL_ENGINE_URL;
    this.apiKey = process.env.NEURAL_ENGINE_API_KEY || process.env.VISORA_ENGINE_API_KEY || "";
    this._hydratingPromise = null;
  }

  /**
   * Internal fetch wrapper with AbortController timeout, optional X-VisOra-API-Key header,
   * and safe JSON parsing (prevents hangs on cold starts or crashes on non-JSON proxy errors).
   */
  async _requestJson(path, options = {}, timeoutMs = 25000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const mergedHeaders = {
      ...(options.headers || {}),
      ...(this.apiKey ? { "X-VisOra-API-Key": this.apiKey } : {}),
    };
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers: mergedHeaders,
        signal: controller.signal,
      });
      const text = await response.text();
      let data = {};
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = { detail: text.slice(0, 200) };
        }
      }
      return { ok: response.ok, status: response.status, data };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Pings the Python Neural Engine to check service status, model profile & FAISS stats.
   */
  async checkHealth() {
    try {
      const { ok, status, data } = await this._requestJson(
        "/api/v1/health",
        { headers: { "Content-Type": "application/json" } },
        5000
      );

      if (!ok) {
        return { online: false, status: "error", code: status };
      }

      return {
        online: true,
        status: data.status,
        app_name: data.app_name,
        version: data.version,
        engine_codename: data.engine_codename,
        model: data.model,
        providers: data.providers,
        patent: data.patent,
        vector_store: data.vector_store,
      };
    } catch (err) {
      return {
        online: false,
        status: "offline",
        message: err.message || "Neural Engine unreachable",
      };
    }
  }

  /**
   * Retrieves live engine telemetry, latency percentiles, and active model profile.
   */
  async getMetrics() {
    try {
      const { ok, data } = await this._requestJson("/api/v1/metrics", {}, 8000);
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Enrolls or updates a single student face into the FAISS 512D vector index.
   */
  async enrollStudent({
    studentId,
    rollno,
    name,
    branch,
    year,
    section,
    imageUrl,
    appendTemplate = false,
  }) {
    if (!imageUrl) {
      console.warn(`[NeuralService] Skipping face enrollment for ${rollno}: No image URL provided.`);
      return { success: false, reason: "NO_IMAGE" };
    }

    try {
      const payload = {
        student_id: String(studentId),
        rollno: String(rollno).trim().toUpperCase(),
        name: String(name).trim(),
        branch: branch || "",
        year: year ? Number(year) : null,
        section: section || "",
        image_url: imageUrl,
        append_template: Boolean(appendTemplate),
      };

      const { ok, data } = await this._requestJson(
        "/api/v1/enroll",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        55000
      );

      if (!ok) {
        console.error(`[NeuralService] Enrollment failed for ${rollno}:`, data.detail || data);
        return { success: false, error: data.detail || "Enrollment rejected" };
      }

      console.log(`[NeuralService] Enrolled ${rollno} in 512D FAISS index (quality=${data.quality?.grade || "OK"}).`);
      return { success: true, data };
    } catch (err) {
      console.warn(`[NeuralService] Could not reach Neural Engine for student ${rollno}:`, err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * High-throughput atomic batch enrollment into FAISS (single disk flush).
   */
  async batchEnrollStudents(students = []) {
    try {
      const payload = {
        students: students
          .filter((s) => s.imageUrl)
          .map((s) => ({
            student_id: String(s.studentId),
            rollno: String(s.rollno).trim().toUpperCase(),
            name: String(s.name).trim(),
            branch: s.branch || "",
            year: s.year ? Number(s.year) : null,
            section: s.section || "",
            image_url: s.imageUrl,
          })),
      };

      const { ok, data } = await this._requestJson(
        "/api/v1/enroll/batch",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
        120000
      );
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Pushes precomputed 512D embeddings directly into FAISS in milliseconds (survives Render restarts).
   */
  async hydrateVectors(records = []) {
    if (!records.length) return { success: true, hydrated: 0 };
    try {
      const { ok, data } = await this._requestJson(
        "/api/v1/enroll/vectors",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ records }),
        },
        55000
      );
      return { success: ok, data };
    } catch (err) {
      console.warn("[NeuralService] Vector hydration error:", err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Self-healing FAISS auto-hydration: if the Neural Engine restarted on an ephemeral
   * filesystem (e.g. Render) and reports 0 vectors, automatically reloads all saved 512D
   * embeddings from MongoDB (plus enrolls any students with real uploaded Cloudinary photos).
   */
  async ensureIndexHydrated(StudentModel) {
    if (this._hydratingPromise) return this._hydratingPromise;

    this._hydratingPromise = (async () => {
      try {
        const health = await this.checkHealth();
        if (!health.online) return { hydrated: 0, online: false };
        if ((health.vector_store?.total_enrolled || 0) > 0) {
          return { hydrated: 0, online: true, alreadyPopulated: true };
        }

        // 1. Fast-path: hydrate all students with persisted 512D vectors in MongoDB (< 10 ms)
        const withEmbeddings = await StudentModel.find({
          "faceEmbedding.511": { $exists: true },
          isGraduated: { $ne: true },
        })
          .select("_id rollno name branch year section faceEmbedding")
          .lean();

        let hydratedCount = 0;
        if (withEmbeddings.length > 0) {
          const payload = withEmbeddings.map((s) => ({
            student_id: String(s._id),
            rollno: s.rollno,
            name: s.name,
            branch: s.branch || "",
            year: s.year ? Number(s.year) : null,
            section: s.section || "",
            embedding: s.faceEmbedding,
          }));
          const res = await this.hydrateVectors(payload);
          if (res.success) {
            hydratedCount += Number(res.data?.hydrated || payload.length);
            console.log(`[NeuralService] Auto-hydrated ${hydratedCount} persisted 512D vectors into FAISS.`);
          }
        }

        // 2. Fallback: enroll real Cloudinary photos that haven't persisted faceEmbedding yet
        const withRealPhotos = await StudentModel.find({
          image: { $regex: /^https:\/\/res\.cloudinary\.com\/(?!visora-institutional)/ },
          "faceEmbedding.511": { $exists: false },
          isGraduated: { $ne: true },
        })
          .select("_id rollno name branch year section image")
          .limit(25)
          .lean();

        for (const s of withRealPhotos) {
          const r = await this.enrollStudent({
            studentId: s._id,
            rollno: s.rollno,
            name: s.name,
            branch: s.branch,
            year: s.year,
            section: s.section,
            imageUrl: s.image,
          });
          if (r.success && Array.isArray(r.data?.embedding) && r.data.embedding.length === 512) {
            hydratedCount++;
            await StudentModel.findByIdAndUpdate(s._id, {
              $set: {
                biometricEnrolled: true,
                biometricEnrolledAt: new Date(),
                faceEmbedding: r.data.embedding,
              },
            });
          }
        }

        return { hydrated: hydratedCount, online: true };
      } catch (err) {
        console.warn("[NeuralService] Auto-hydration skipped:", err.message);
        return { hydrated: 0, error: err.message };
      } finally {
        this._hydratingPromise = null;
      }
    })();

    return this._hydratingPromise;
  }

  /**
   * Removes all face templates for a student from the FAISS index.
   */
  async removeStudent(studentId) {
    try {
      const { ok, data } = await this._requestJson(`/api/v1/remove/${studentId}`, {
        method: "DELETE",
      });
      return { success: ok, data };
    } catch (err) {
      console.warn(`[NeuralService] Could not remove student vector ${studentId}:`, err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Direct batched 1:N face identification from an image snapshot.
   */
  async identifyFaces({ imageUrl, imageBase64, branch, section, year }) {
    try {
      const payload = {
        image_url: imageUrl || null,
        image_base64: imageBase64 || null,
        filter_branch: branch || null,
        filter_section: section || null,
        filter_year: year ? Number(year) : null,
      };

      const { ok, data } = await this._requestJson("/api/v1/identify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!ok) {
        return { success: false, error: data.detail || "Identification failed" };
      }

      return data;
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Registers a lecture slot with the APScheduler Automation Module (Patent Claims 1c, 3).
   */
  async registerScheduleSlot({
    slotId,
    subject,
    branch,
    year,
    section,
    startTime,
    endTime,
    minOffsetMin,
    maxOffsetMin,
    minPresenceDurationMin,
    room,
    runRelativeSeconds,
  }) {
    try {
      const payload = {
        slot_id: String(slotId),
        subject: String(subject),
        branch: String(branch),
        year: Number(year),
        section: String(section),
        start_time: startTime || "09:00",
        end_time: endTime || "10:00",
        min_offset_min: minOffsetMin || 10,
        max_offset_min: maxOffsetMin || 25,
        min_presence_duration_min: minPresenceDurationMin || 15,
        room: room || "ROOM_101",
        run_relative_seconds: runRelativeSeconds ?? null,
      };

      const { ok, data } = await this._requestJson("/api/v1/schedule/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      return { success: ok, data };
    } catch (err) {
      console.warn("[NeuralService] Failed to register lecture schedule with APScheduler:", err.message);
      return { success: false, error: err.message };
    }
  }

  /**
   * Retrieves all scheduled lecture slots and their randomized trigger states.
   */
  async getScheduledSlots() {
    try {
      const { ok, data } = await this._requestJson("/api/v1/schedule/slots", {}, 10000);
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Forces an immediate randomized capture trigger execution.
   */
  async triggerSlotCapture(slotId) {
    try {
      const { ok, data } = await this._requestJson(`/api/v1/schedule/trigger/${slotId}`, {
        method: "POST",
      });
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Retrieves real-time student dwell times and presence duration breakdown (Patent Claims 1d, 4).
   */
  async getSessionPresence(sessionId) {
    try {
      const { ok, data } = await this._requestJson(`/api/v1/audit/session/${sessionId}/presence`, {}, 10000);
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Forces adaptive reactivation of camera recognition for new entrants (Patent Claim 1d).
   */
  async reactivateSession(sessionId) {
    try {
      const { ok, data } = await this._requestJson(`/api/v1/audit/session/${sessionId}/reactivate`, {
        method: "POST",
      });
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  /**
   * Retrieves deferred consolidated neural attendance for institutional portal checkbox auto-ticking (Patent Claims 1e, 6).
   */
  async getConsolidatedAttendance({ branch, year, section, subject, sessionId }) {
    try {
      const params = new URLSearchParams();
      if (branch) params.append("branch", branch);
      if (year) params.append("year", String(year));
      if (section) params.append("section", section);
      if (subject) params.append("subject", subject);
      if (sessionId) params.append("session_id", sessionId);

      const { ok, data } = await this._requestJson(`/api/v1/audit/consolidated?${params.toString()}`);
      return { success: ok, data };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
}

export const neuralService = new NeuralService();
export default neuralService;
