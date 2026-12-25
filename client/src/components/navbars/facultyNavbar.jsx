import React, { useEffect, useState } from "react";
import {
  FiHome,
  FiUsers,
  FiUser,
  FiSettings,
  FiBell,
  FiFileText,
  FiPieChart,
  FiCalendar,
  FiActivity,
  FiCpu,
} from "react-icons/fi";
import axios from "axios";
import { useAppContext } from "../../context/AppContext";
import PortalShell from "./PortalShell";

const FacultyNavbar = ({ children }) => {
  const {
    logout,
    sidebarOpen,
    setSidebarOpen,
    profileOpen,
    setProfileOpen,
    user,
    authReady,
    facultyInfo,
    setFacultyInfo,
  } = useAppContext();

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      if (!authReady) return;
      if (!user?.token || user.role !== "faculty") return;

      try {
        setLoadingProfile(true);
        if (!facultyInfo) {
          const res = await axios.get(`/api/faculty/is-auth`);
          if (res.data.success) {
            setFacultyInfo(res.data.faculty);
          }
        }

        const notifRes = await axios.get(`/api/notifications/faculty`);
        if (notifRes.data.success) {
          setUnreadCount(notifRes.data.unread || 0);
        }
      } catch (err) {
        console.error("Error fetching faculty data:", err);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchData();
  }, [authReady, user?.token, user?.role, facultyInfo?._id, setFacultyInfo]);

  const getProfileImage = () => {
    if (facultyInfo?.image && !imgError) return facultyInfo.image;
    const name = facultyInfo?.name || "Faculty";
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(
      name
    )}&background=0891B2&color=fff&bold=true`;
  };

  const sections = [
    {
      title: "Teaching & Vision",
      items: [
        { to: "/faculty/home", icon: <FiHome />, text: "Home" },
        { to: "/faculty/neural-attendance", icon: <FiCpu />, text: "Neural Scanner", pill: "AI" },
        { to: "/faculty/manual-attendance", icon: <FiUsers />, text: "Manual Roster" },
        { to: "/faculty/schedule", icon: <FiCalendar />, text: "My Schedule" },
        { to: "/faculty/dashboard", icon: <FiPieChart />, text: "Analytics" },
      ],
    },
    {
      title: "Records & Account",
      items: [
        { to: "/faculty/reports", icon: <FiFileText />, text: "Reports" },
        { to: "/faculty/logs", icon: <FiActivity />, text: "Logs" },
        {
          to: "/faculty/notifications",
          icon: <FiBell />,
          text: "Notifications",
          badgeCount: unreadCount,
        },
        { to: "/faculty/settings", icon: <FiSettings />, text: "Settings" },
        { to: "/faculty/profile", icon: <FiUser />, text: "My Profile" },
      ],
    },
  ];

  const dropdownLinks = [
    { to: "/faculty/profile", icon: <FiUser size={15} />, text: "My Profile" },
    { to: "/faculty/settings", icon: <FiSettings size={15} />, text: "Settings" },
  ];

  return (
    <PortalShell
      role="faculty"
      homePath="/faculty/home"
      notificationsPath="/faculty/notifications"
      sections={sections}
      dropdownLinks={dropdownLinks}
      userName={facultyInfo?.name || "Faculty"}
      userSubtext={user?.role || "faculty"}
      userEmail={facultyInfo?.mail || "faculty@visora.edu"}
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

export default FacultyNavbar;
