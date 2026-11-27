import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext.jsx";
import { USER_ROLES } from "../constants/roles.js";
import api from "../services/api.js";

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    return localStorage.getItem("activeProjectId") || "";
  });
  const [loadingProjects, setLoadingProjects] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      return;
    }
    setLoadingProjects(true);
    try {
      let endpoint = null;
      if (user.role === USER_ROLES.PROJECT_MANAGER || user.role === USER_ROLES.GENERAL_MANAGER) {
        endpoint = "/api/project-manager/projects";
      } else if (user.role === USER_ROLES.SITE_ENGINEER) {
        endpoint = "/api/site-engineer/projects";
      }
      if (!endpoint) {
        setLoadingProjects(false);
        return;
      }
      const res = await api.get(endpoint);
      const list = res.data?.data?.projects || res.data?.data || [];
      const normalized = Array.isArray(list) ? list : [];
      setProjects(normalized);

      if (normalized.length > 0) {
        setSelectedProjectId((prev) => {
          if (prev && normalized.some((p) => p.id === prev)) return prev;
          const firstId = normalized[0].id;
          localStorage.setItem("activeProjectId", firstId);
          return firstId;
        });
      }
    } catch (err) {
      console.warn("Failed to load project context list:", err?.message);
    } finally {
      setLoadingProjects(false);
    }
  }, [user]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const selectProject = useCallback((projectId) => {
    setSelectedProjectId(projectId);
    if (projectId) {
      localStorage.setItem("activeProjectId", projectId);
    } else {
      localStorage.removeItem("activeProjectId");
    }
  }, []);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  return (
    <ProjectContext.Provider
      value={{
        projects,
        selectedProjectId,
        selectedProject,
        selectProject,
        loadingProjects,
        refreshProjects: loadProjects,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProjectContext() {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    return {
      projects: [],
      selectedProjectId: "",
      selectedProject: null,
      selectProject: () => {},
      loadingProjects: false,
      refreshProjects: () => {},
    };
  }
  return ctx;
}
