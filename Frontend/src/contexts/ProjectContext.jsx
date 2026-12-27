import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext.jsx";
import { USER_ROLES } from "../constants/roles.js";
import { clearQueryCache, dedupeFetch } from "../lib/queryCache.js";
import api from "../services/api.js";

const ProjectContext = createContext(null);

function getStorageKey(userId) {
  return userId ? `activeProjectId:${userId}` : "activeProjectId";
}

export function ProjectProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const userRole = user?.role;
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [loadingProjects, setLoadingProjects] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!userId) {
      clearQueryCache();
      setProjects([]);
      setSelectedProjectId("");
      return;
    }

    let endpoint = null;
    if (userRole === USER_ROLES.PROJECT_MANAGER || userRole === USER_ROLES.GENERAL_MANAGER) {
      endpoint = "/api/project-manager/projects?limit=100";
    } else if (userRole === USER_ROLES.SITE_ENGINEER) {
      endpoint = "/api/site-engineer/projects?limit=100";
    }

    if (!endpoint) {
      setProjects([]);
      setSelectedProjectId("");
      setLoadingProjects(false);
      return;
    }

    setLoadingProjects(true);
    try {
      const res = await dedupeFetch(`GET:${endpoint}`, () => api.get(endpoint));
      const list = res.data?.data?.projects || res.data?.data || [];
      const normalized = Array.isArray(list) ? list : [];
      setProjects(normalized);

      const key = getStorageKey(userId);
      const storedId = localStorage.getItem(key) || "";

      if (normalized.length === 0) {
        setSelectedProjectId("");
        localStorage.removeItem(key);
      } else {
        setSelectedProjectId((prev) => {
          const candidate = prev || storedId;
          if (candidate && normalized.some((p) => p.id === candidate)) {
            localStorage.setItem(key, candidate);
            return candidate;
          }
          localStorage.removeItem(key);
          return "";
        });
      }
    } catch (err) {
      console.warn("Failed to load project context list:", err?.message);
    } finally {
      setLoadingProjects(false);
    }
  }, [userId, userRole]);

  useEffect(() => {
    if (!userId) {
      clearQueryCache();
      setProjects([]);
      setSelectedProjectId("");
    }
  }, [userId]);

  const selectProject = useCallback(
    (projectId) => {
      const key = getStorageKey(user?.id);
      const valid = !projectId || projects.some((p) => p.id === projectId);
      const nextId = valid ? projectId || "" : "";
      setSelectedProjectId(nextId);
      if (nextId) {
        localStorage.setItem(key, nextId);
      } else {
        localStorage.removeItem(key);
      }
    },
    [user?.id, projects]
  );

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
