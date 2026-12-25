import React, { useEffect, useState } from "react";
import {
  FiHome,
  FiUsers,
  FiUser,
  FiSettings,
  FiBell,
  FiFileText,
  FiPieChart,
  FiActivity,
} from "react-icons/fi";
import axios from "axios";
import { useAppContext } from "../../context/AppContext";
import PortalShell from "./PortalShell";

const AdminNavbar = ({ children }) => {
  const {
    logout,
    sidebarOpen,
    setSidebarOpen,
    profileOpen,
    setProfileOpen,
    adminInfo,
    setAdminInfo,
    user,
    authReady,
  } = useAppContext();

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchAdminData = async () => {
      if (!authReady) return;
      if (!user?.token || user.role !== "admin") {
        setLoadingProfile(false);
        return;
      }

      try {
        setLoadingProfile(true);
        const profileRes = await axios.get(`/api/admin/is-auth`);
        if (profileRes.data.success) {
          setAdminInfo(profileRes.data.admin);
        }

        const notifRes = await axios.get(`/api/notifications/admin`);
        if (notifRes.data.success) {
          setUnreadCount(notifRes.data.unread || 0);
        }
      } catch (err) {
        console.error("Error fetching admin data:", err);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchAdminData();
  }, [authReady, user?.token, user?.role, setAdminInfo]);

  const getProfileImage = () => {
    if (adminInfo?.image && !imgError) return adminInfo.image;
    const name = adminInfo?.name || "Admin";
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(
      name
    )}&background=312E81&color=fff&bold=true`;
  };

  const sections = [
    {
      title: "Command Core",
      items: [
        { to: "/admin/home", icon: <FiHome />, text: "Command Center" },
        { to: "/admin/dashboard", icon: <FiPieChart />, text: "System Analytics" },
        { to: "/admin/faculty-management", icon: <FiUsers />, text: "Faculty Directory" },
        { to: "/admin/student-management", icon: <FiUsers />, text: "Student Directory" },
      ],
    },
    {
      title: "Governance & Audit",
      items: [
        { to: "/admin/reports", icon: <FiFileText />, text: "Reports" },
        { to: "/admin/logs", icon: <FiActivity />, text: "Audit Logs" },
        {
          to: "/admin/notifications",
          icon: <FiBell />,
          text: "Notifications",
          badgeCount: unreadCount,
        },
        { to: "/admin/settings", icon: <FiSettings />, text: "Settings" },
        { to: "/admin/profile", icon: <FiUser />, text: "My Profile" },
      ],
    },
  ];

  const dropdownLinks = [
    { to: "/admin/profile", icon: <FiUser size={15} />, text: "My Profile" },
    { to: "/admin/settings", icon: <FiSettings size={15} />, text: "System Settings" },
  ];

  return (
    <PortalShell
      role="admin"
      homePath="/admin/home"
      notificationsPath="/admin/notifications"
      sections={sections}
      dropdownLinks={dropdownLinks}
      userName={adminInfo?.name || "Admin"}
      userSubtext={user?.role || "admin"}
      userEmail={adminInfo?.mail || "admin@visora.edu"}
      profileImage={getProfileImage()}
      onImageError={() => setImgError(true)}
      loadingProfile={loadingProfile}
      unreadCount={unreadCount}
      sidebarOpen={sidebarOpen}
      setSidebarOpen={setSidebarOpen}
      profileOpen={profileOpen}
      setProfileOpen={setProfileOpen}
      authReady={authReady}
      logout={logout}
    >
      {children}
    </PortalShell>
  );
};

export default AdminNavbar;
