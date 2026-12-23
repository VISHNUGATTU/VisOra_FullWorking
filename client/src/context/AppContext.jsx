import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import axios from "axios";

export const AppContext = createContext();

// Global Axios Config
axios.defaults.withCredentials = true;
const backendUrl =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:6446"
    : typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:6446");
axios.defaults.baseURL = backendUrl;

// Restore Bearer token header immediately if stored (supports cross-origin Vercel -> Render when 3P cookies are blocked)
const savedToken = typeof window !== "undefined" ? sessionStorage.getItem("visora_token") : null;
if (savedToken) {
  axios.defaults.headers.common["Authorization"] = `Bearer ${savedToken}`;
}

export const AppContextProvider = ({ children }) => {
  const navigate = useNavigate();

  const [user, setUser] = useState({ token: null, role: null });
  const [authReady, setAuthReady] = useState(false);

  const [adminInfo, setAdminInfo] = useState(null);
  const [facultyInfo, setFacultyInfo] = useState(null);
  const [studentInfo, setStudentInfo] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);

  const clearClientSession = useCallback(() => {
    sessionStorage.removeItem("role");
    sessionStorage.removeItem("visora_token");
    delete axios.defaults.headers.common["Authorization"];
    setUser({ token: null, role: null });
    setAdminInfo(null);
    setFacultyInfo(null);
    setStudentInfo(null);
  }, []);

  const checkAuth = useCallback(async (overrideRole = null, overrideToken = null) => {
    try {
      const role = overrideRole || sessionStorage.getItem("role");
      const storedToken = overrideToken || sessionStorage.getItem("visora_token");

      if (storedToken) {
        axios.defaults.headers.common["Authorization"] = `Bearer ${storedToken}`;
      }

      setAdminInfo(null);
      setFacultyInfo(null);
      setStudentInfo(null);

      if (!role) {
        setUser({ token: null, role: null });
        setAuthReady(true);
        return false;
      }

      const { data } = await axios.get(`/api/${role}/is-auth`, {
        withCredentials: true,
        headers: storedToken ? { Authorization: `Bearer ${storedToken}` } : undefined,
      });

      if (data.success) {
        setUser({ token: storedToken || "cookie-auth", role });

        if (role === "admin" && data.admin) {
          setAdminInfo(data.admin);
        } else if (role === "faculty" && data.faculty) {
          setFacultyInfo(data.faculty);
        } else if (role === "student" && data.student) {
          setStudentInfo(data.student);
        }
        return true;
      } else {
        clearClientSession();
        return false;
      }
    } catch (error) {
      const status = error?.response?.status;
      // 401/403/404 means session expired, cleared DB, or stale browser storage — reset cleanly without alarming noise
      if (status !== 401 && status !== 403 && status !== 404) {
        console.error("Auth check error:", error);
      }
      clearClientSession();
      return false;
    } finally {
      setAuthReady(true);
    }
  }, [clearClientSession]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = (role, token, data = null) => {
    sessionStorage.setItem("role", role);
    if (token && token !== "cookie-auth") {
      sessionStorage.setItem("visora_token", token);
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    }
    setUser({ token: token || "cookie-auth", role });

    if (role === "admin" && data) setAdminInfo(data);
    if (role === "faculty" && data) setFacultyInfo(data);
    if (role === "student" && data) setStudentInfo(data);

    setAuthReady(true);
  };

  const logout = async () => {
    const role = sessionStorage.getItem("role");
    try {
      if (role) await axios.post(`/api/${role}/logout`);
    } catch (error) {
      console.error(error);
    } finally {
      sessionStorage.clear();
      clearClientSession();
      toast.success("Logged out");
      navigate("/portal");
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        checkAuth,
        login,
        logout,
        sidebarOpen,
        setSidebarOpen,
        profileOpen,
        setProfileOpen,

        adminInfo,
        setAdminInfo,

        facultyInfo,
        setFacultyInfo,

        studentInfo,
        setStudentInfo,

        axios,
        backendUrl,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
