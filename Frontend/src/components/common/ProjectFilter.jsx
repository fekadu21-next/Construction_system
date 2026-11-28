import FilterSelect from "./FilterSelect.jsx";

/** Project filter for page headers. Mirrors the shared project-selector wording. */
export default function ProjectFilter({
  projects = [],
  value,
  onChange,
  includeAll = true,
  allValue = "ALL",
  allLabel = "All projects",
  label = "Filter by project",
  className = "",
}) {
  return (
    <FilterSelect aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={className}>
      {includeAll && <option value={allValue}>{allLabel}</option>}
      {projects.map((project) => (
        <option key={project.id} value={project.id}>
          {project.projectCode ? `[${project.projectCode}] ` : ""}
          {project.projectName ?? project.name}
        </option>
      ))}
    </FilterSelect>
  );
}