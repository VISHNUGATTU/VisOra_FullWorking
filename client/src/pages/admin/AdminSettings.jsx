import React, { useState } from "react";
import {
  FiUser,
  FiLock,
  FiLogOut,
  FiChevronRight,
  FiShield,
  FiLayers,
  FiX,
  FiCheckCircle,
  FiKey
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAppContext } from "../../context/AppContext";

const AdminSettings = () => {
  const navigate = useNavigate();
  const { axios, adminInfo, logout } = useAppContext();

  // --- STATE FOR DUAL PASSWORD PROMOTION POPUP ---
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [authData, setAuthData] = useState({ pass1: "", pass2: "" });
  const [verifying, setVerifying] = useState(false);

  // --- STATE FOR CHANGE ADMIN SECURITY KEYS MODAL ---
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [changingKeys, setChangingKeys] = useState(false);
  const [keyForm, setKeyForm] = useState({
    currentPassword1: "",
    currentPassword2: "",
    newPassword1: "",
    newPassword2: "",
  });

  /* ================= LOGOUT (CLEARS FULL CLIENT SESSION) ================= */
  const handleLogout = async () => {
    await logout();
  };

  /* ================= VERIFY DUAL PASSWORDS ================= */
  const handlePromoteAccess = async (e) => {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);

    try {
      const payload = {
        passwordOne: authData.pass1,
        passwordTwo: authData.pass2
      };

      const { data } = await axios.post("/api/admin/verify-passwords", payload);

      if (data.success) {
        toast.success("Identity Verified.");
        setShowPromoteModal(false);
        setAuthData({ pass1: "", pass2: "" });
        navigate("/admin/promote-batch");
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || "Verification Failed");
    } finally {
      setVerifying(false);
    }
  };

  /* ================= CHANGE ADMIN SECURITY KEYS ================= */
  const handleChangeKeys = async (e) => {
    e.preventDefault();
    if (changingKeys) return;

    if (!keyForm.currentPassword1 || !keyForm.currentPassword2) {
      return toast.error("Enter both current security keys to authorize.");
    }
    if (!keyForm.newPassword1 && !keyForm.newPassword2) {
      return toast.error("Enter at least one new security key to update.");
    }
    if (keyForm.newPassword1 && keyForm.newPassword1.length < 6) {
      return toast.error("New Primary Key must be at least 6 characters.");
    }
    if (keyForm.newPassword2 && keyForm.newPassword2.length < 6) {
      return toast.error("New Secondary Key must be at least 6 characters.");
    }

    setChangingKeys(true);
    try {
      const { data } = await axios.post("/api/admin/change-password", {
        currentPassword1: keyForm.currentPassword1,
        currentPassword2: keyForm.currentPassword2,
        newPassword1: keyForm.newPassword1 || undefined,
        newPassword2: keyForm.newPassword2 || undefined,
      });

      if (data.success) {
        toast.success(data.message || "Admin security keys updated!");
        setShowPasswordModal(false);
        setKeyForm({
          currentPassword1: "",
          currentPassword2: "",
          newPassword1: "",
          newPassword2: "",
        });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update security keys");
    } finally {
      setChangingKeys(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 animate-fade-in-up pb-10 relative">

      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your admin account and security
        </p>
      </div>

      {/* ================= ACCOUNT ================= */}
      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm">
        <h2 className="px-6 pt-6 text-sm font-bold text-slate-400 uppercase">
          Account
        </h2>
        <div className="divide-y">
          <button onClick={() => navigate("/admin/edit-profile")} className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-3">
              <FiUser className="text-indigo-600" />
              <span className="font-medium text-slate-700">Edit Profile</span>
            </div>
            <FiChevronRight className="text-slate-400" />
          </button>
          <button onClick={() => setShowPasswordModal(true)} className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors">
            <div className="flex items-center gap-3">
              <FiLock className="text-indigo-600" />
              <span className="font-medium text-slate-700">Change Security Keys</span>
            </div>
            <FiChevronRight className="text-slate-400" />
          </button>
        </div>
      </section>

      {/* ================= ACADEMIC OPERATIONS ================= */}
      <section className="bg-white rounded-3xl border border-indigo-100 shadow-sm overflow-hidden">
        <h2 className="px-6 pt-6 text-sm font-bold text-indigo-400 uppercase flex items-center gap-2">
          <FiLayers /> Academic Operations
        </h2>
        <div className="p-2">
          <button
            type="button"
            onClick={() => setShowPromoteModal(true)}
            className="w-full flex items-center justify-between px-4 py-4 m-2 bg-indigo-50 hover:bg-indigo-100 rounded-2xl cursor-pointer border border-indigo-200 transition-all group text-left"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-indigo-600 shadow-sm">
                <FiLayers size={20} />
              </div>
              <div>
                <h3 className="font-bold text-indigo-900 group-hover:text-indigo-700 transition-colors">Promote Students</h3>
                <p className="text-xs text-indigo-600/80">Restricted Access (Dual Auth)</p>
              </div>
            </div>
            <FiChevronRight className="text-indigo-400 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </section>

      {/* ================= SECURITY & SYSTEM ================= */}
      <section className="bg-white rounded-3xl border border-red-100 shadow-sm">
        <h2 className="px-6 pt-6 text-sm font-bold text-red-400 uppercase">Security</h2>
        <div className="divide-y">
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-6 py-4 text-red-600 hover:bg-red-50 transition-colors">
            <FiLogOut />
            <span className="font-semibold">Logout</span>
          </button>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm">
        <h2 className="px-6 pt-6 text-sm font-bold text-slate-400 uppercase">System Info</h2>
        <div className="px-6 py-4 space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Admin ID</span>
            <span className="font-mono font-medium text-slate-700">{adminInfo?.adminId || "—"}</span>
          </div>
        </div>
      </section>

      {/* ================= CHANGE ADMIN SECURITY KEYS MODAL ================= */}
      {showPasswordModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C1D]/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowPasswordModal(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <FiLock className="text-indigo-600" /> Rotate Admin Security Keys
                </h3>
                <p className="text-xs text-slate-500 mt-1">Verify both active keys, then set new key(s).</p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <FiX size={20} />
              </button>
            </div>

            <form onSubmit={handleChangeKeys} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Current Key 1 *</label>
                  <input
                    type="password"
                    required
                    value={keyForm.currentPassword1}
                    onChange={(e) => setKeyForm({ ...keyForm, currentPassword1: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-sm"
                    placeholder="Current Primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Current Key 2 *</label>
                  <input
                    type="password"
                    required
                    value={keyForm.currentPassword2}
                    onChange={(e) => setKeyForm({ ...keyForm, currentPassword2: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-sm"
                    placeholder="Current Secondary"
                  />
                </div>
              </div>

              <hr className="border-slate-100" />

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">New Primary Key (optional)</label>
                <input
                  type="password"
                  value={keyForm.newPassword1}
                  onChange={(e) => setKeyForm({ ...keyForm, newPassword1: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-sm"
                  placeholder="Min 6 characters (leave blank to keep)"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">New Secondary Key (optional)</label>
                <input
                  type="password"
                  value={keyForm.newPassword2}
                  onChange={(e) => setKeyForm({ ...keyForm, newPassword2: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-sm"
                  placeholder="Min 6 characters (leave blank to keep)"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-sm transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changingKeys}
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition disabled:opacity-60 text-sm flex items-center justify-center gap-2"
                >
                  {changingKeys ? "Updating..." : <><FiCheckCircle /> Update Keys</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DUAL PASSWORD MODAL ================= */}
      {showPromoteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060C1D]/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={() => setShowPromoteModal(false)}
        >
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>

            <div className="bg-slate-50 p-6 border-b border-slate-100 flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <FiShield className="text-red-600" /> Dual Authentication
                </h3>
                <p className="text-xs text-slate-500 mt-1">High Security Zone. Enter both keys.</p>
              </div>
              <button onClick={() => setShowPromoteModal(false)} className="p-1 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors">
                <FiX size={20} />
              </button>
            </div>

            <form onSubmit={handlePromoteAccess} className="p-6 space-y-5">
              <div>
                <label className="flex text-xs font-bold text-slate-500 uppercase mb-1 ml-1 items-center gap-1">
                  <FiKey className="text-indigo-500" /> Password 1
                </label>
                <input
                  type="password"
                  value={authData.pass1}
                  onChange={(e) => setAuthData({ ...authData, pass1: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-slate-800 text-center tracking-widest font-bold placeholder:font-normal placeholder:tracking-normal placeholder:text-sm"
                  placeholder="Enter Primary Password"
                  autoFocus
                  required
                />
              </div>

              <div>
                <label className="flex text-xs font-bold text-slate-500 uppercase mb-1 ml-1 items-center gap-1">
                  <FiKey className="text-indigo-500" /> Password 2
                </label>
                <input
                  type="password"
                  value={authData.pass2}
                  onChange={(e) => setAuthData({ ...authData, pass2: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] outline-none text-slate-800 text-center tracking-widest font-bold placeholder:font-normal placeholder:tracking-normal placeholder:text-sm"
                  placeholder="Enter Secondary Password"
                  required
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full py-3 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95 disabled:opacity-70 flex justify-center items-center gap-2"
                >
                  {verifying ? <span className="animate-pulse">Validating Credentials...</span> : <><FiCheckCircle /> Authenticate</>}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

    </div>
  );
};

export default AdminSettings;
