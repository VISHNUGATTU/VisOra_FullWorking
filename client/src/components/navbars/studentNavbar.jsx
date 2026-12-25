import React, { useEffect, useState } from "react";
import {
  FiHome,
  FiUser,
  FiSettings,
  FiBell,
  FiFileText,
  FiTrendingUp,
  FiClock,
  FiCalendar,
} from "react-icons/fi";
import axios from "axios";
import { useAppContext } from "../../context/AppContext";
import PortalShell from "./PortalShell";

const StudentNavbar = ({ children }) => {
  const {
    logout,
    sidebarOpen,
    setSidebarOpen,
    profileOpen,
    setProfileOpen,
    user,
    authReady,
    studentInfo,
    setStudentInfo,
  } = useAppContext();

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      if (!authReady) return;
      if (!user?.token || user.role !== "student") return;

      try {
        setLoadingProfile(true);
        if (!studentInfo) {
          const res = await axios.get(`/api/student/is-auth`);
          if (res.data.success) {
            setStudentInfo(res.data.student);
          }
        }

        const notifRes = await axios.get(`/api/notifications/student`);
        if (notifRes.data.success) {
          setUnreadCount(notifRes.data.unread || 0);
        }
      } catch (err) {
        console.error("Error fetching student data:", err);
      } finally {
        setLoadingProfile(false);
      }
    };

    fetchData();
  }, [authReady, user?.token, user?.role, studentInfo?._id, setStudentInfo]);

  const getProfileImage = () => {
    if (studentInfo?.image && !imgError) return studentInfo.image;
    const name = studentInfo?.name || "Student";
    return `https://ui-avatars.com/api/?name=${encodeURIComponent(
      name
    )}&background=2563EB&color=fff&bold=true`;
  };

  const sections = [
    {
      title: "Academic Overview",
      items: [
        { to: "/student/home", icon: <FiHome />, text: "Home" },
        { to: "/student/dashboard", icon: <FiTrendingUp />, text: "Attendance Stats" },
        { to: "/student/attendance-history", icon: <FiClock />, text: "Absence History" },
        { to: "/student/schedule", icon: <FiCalendar />, text: "Class Schedule" },
        { to: "/student/reports", icon: <FiFileText />, text: "Reports" },
      ],
    },
    {
      title: "Identity & Logs",
      items: [
        { to: "/student/logs", icon: <FiClock />, text: "Activity Logs" },
        {
          to: "/student/notifications",
          icon: <FiBell />,
          text: "Notifications",
          badgeCount: unreadCount,
        },
        { to: "/student/settings", icon: <FiSettings />, text: "Settings" },
        { to: "/student/profile", icon: <FiUser />, text: "My Profile" },
      ],
    },
  ];

  const dropdownLinks = [
    { to: "/student/profile", icon: <FiUser size={15} />, text: "My Profile" },
    { to: "/student/settings", icon: <FiSettings size={15} />, text: "Settings" },
    { to: "/student/notifications", icon: <FiBell size={15} />, text: "Notifications" },
    { to: "/student/logs", icon: <FiClock size={15} />, text: "Activity Logs" },
  ];

  return (
    <PortalShell
      role="student"
      homePath="/student/home"
      notificationsPath="/student/notifications"
      sections={sections}
      dropdownLinks={dropdownLinks}
      userName={studentInfo?.name || "Student"}
      userSubtext={studentInfo?.rollno || "Student"}
      userEmail={studentInfo?.mail || "student@visora.edu"}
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

export default StudentNavbar;
