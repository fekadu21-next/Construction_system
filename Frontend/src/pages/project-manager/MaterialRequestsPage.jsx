import React, { useState, useEffect, useMemo } from "react";
import {
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  AlertCircle,
  TrendingUp,
  FileText,
  Building2,
  Paperclip,
  History,
  Send,
} from "lucide-react";
import {
  DataTable,
  StatusBadge,
  StatisticsCard,
  PageHeader,
  CreateEditModal,
  DetailDrawer,
  FormField,
} from "../../components/common/index.js";
import { projectManagerService } from "../../services/project-manager/projectManagerService.js";

export default function PMMaterialRequestsPage() {
  // Data State
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [urgencyFilter, setUrgencyFilter] = useState("ALL");

  // Interaction State
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Review Modal State
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    request: null,
    decision: "APPROVE", // "APPROVE" | "PARTIAL_APPROVE" | "REQUEST_CHANGES" | "REJECT" | "SENT_TO_PROCUREMENT"
    approvedQuantity: "",
    reason: "",
    comments: "",
  });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Feedback Notification Banner
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Fetch initial dropdowns & requests
  const fetchRequests = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (selectedProjectId && selectedProjectId !== "ALL") params.projectId = selectedProjectId;
      if (statusFilter && statusFilter !== "ALL") params.status = statusFilter;
      if (urgencyFilter && urgencyFilter !== "ALL") params.urgency = urgencyFilter;

      const [reqRes, projRes] = await Promise.all([
        projectManagerService.getMaterialRequests(params),
        projectManagerService.getProjects(),
      ]);

      if (reqRes && reqRes.success) {
        setRequests(reqRes.data.requests || []);
      } else {
        setError(reqRes?.error || "Failed to load material requests.");
      }

      if (projRes && projRes.success) {
        setProjects(projRes.data.projects || []);
      }
    } catch {
      setError("Failed to communicate with material request service.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [selectedProjectId, statusFilter, urgencyFilter]);

  // Statistics Calculation (Part 2.F)
  const statistics = useMemo(() => {
    const total = requests.length;
    let pending = 0;
    let approved = 0;
    let rejected = 0;

    requests.forEach((r) => {
      const st = String(r.status).toUpperCase();
      if (st === "PENDING") pending++;
      else if (st === "APPROVED" || st === "PARTIALLY_APPROVED" || st === "SENT_TO_PROCUREMENT" || st === "FULFILLED") approved++;
      else if (st === "REJECTED") rejected++;
    });

    return { total, pending, approved, rejected };
  }, [requests]);

  // Review Form Submit (Approve, Partially Approve, Reject, Request Modification, Send to Procurement)
  const handleReviewSubmit = async () => {
    const { request, decision, approvedQuantity, reason, comments } = reviewModal;
    if (!request) return;

    const notes = [reason, comments].filter(Boolean).join(" - ") || "Reviewed by Project Manager";

    setSubmittingReview(true);
    try {
      let res;
      if (decision === "APPROVE") {
        res = await projectManagerService.approveMaterialRequest(request.id, notes);
      } else if (decision === "PARTIAL_APPROVE") {
        const qty = parseFloat(approvedQuantity);
        const reqQty = Number(request.items?.[0]?.quantity || 1);
        if (isNaN(qty) || qty <= 0) {
          showFeedback("error", "Please provide a valid partial quantity greater than zero.");
          setSubmittingReview(false);
          return;
        }
        if (qty > reqQty) {
          showFeedback("error", `Approval quantity cannot exceed requested quantity (${reqQty}).`);
          setSubmittingReview(false);
          return;
        }

        res = await projectManagerService.partiallyApproveMaterialRequest(request.id, {
          approvedItems: request.items?.map((it) => ({
            id: it.id,
            approvedQuantity: Math.min(qty, Number(it.quantity || 1)),
          })),
          notes,
        });
      } else if (decision === "REQUEST_CHANGES") {
        res = await projectManagerService.requestChangesMaterialRequest(request.id, notes);
      } else {
        res = await projectManagerService.rejectMaterialRequest(request.id, notes);
      }

      if (res && res.success) {
        showFeedback("success", res.message || "Material request decision saved.");
        setReviewModal({
          isOpen: false,
          request: null,
          decision: "APPROVE",
          approvedQuantity: "",
          reason: "",
          comments: "",
        });
        if (selectedRequest && selectedRequest.id === request.id) {
          setSelectedRequest(null);
        }
        await fetchRequests();
      } else {
        showFeedback("error", res?.error || "Failed to process decision.");
      }
    } catch {
      showFeedback("error", "An error occurred while saving decision.");
    } finally {
      setSubmittingReview(false);
    }
  };

  // Columns Definition matching Part 2.F
  const columns = [
    {
      key: "requestNumber",
      label: "Request ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400">
          {row.requestNumber || (row.id ? row.id.substring(0, 8).toUpperCase() : "—")}
        </span>
      ),
    },
    {
      key: "material",
      label: "Material Name",
      sortable: true,
      sortKey: "requestedMaterials",
      render: (row) => {
        const firstItem = row.items?.[0];
        const extraCount = (row.items?.length || 1) - 1;
        return (
          <div>
            <div className="font-bold text-slate-900 dark:text-white truncate max-w-xs">
              {firstItem?.itemName || row.requestedMaterials || "Materials"}
            </div>
            {extraCount > 0 && (
              <span className="text-[11px] text-slate-400">
                +{extraCount} additional {extraCount === 1 ? "item" : "items"}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "project",
      label: "Project",
      sortable: true,
      sortKey: "project.projectName",
      render: (row) => (
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.project?.projectName || "Construction Project"}
        </span>
      ),
    },
    {
      key: "requestedBy",
      label: "Requested By",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {row.requestedBy?.fullName || "Site Engineer"}
        </span>
      ),
    },
    {
      key: "requestedQuantity",
      label: "Requested Quantity",
      render: (row) => {
        const item = row.items?.[0];
        return (
          <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
            {item ? `${item.quantity} ${item.unit || "PCS"}` : "1 Batch"}
          </span>
        );
      },
    },
    {
      key: "approvedQuantity",
      label: "Approved Quantity",
      render: (row) => {
        const item = row.items?.[0];
        if (!item || item.approvedQuantity === null || item.approvedQuantity === undefined) {
          return <span className="text-xs text-slate-400">—</span>;
        }
        return (
          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
            {item.approvedQuantity} {item.unit || "PCS"}
          </span>
        );
      },
    },
    {
      key: "requiredDate",
      label: "Required Date",
      sortable: true,
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {row.requiredDate ? String(row.requiredDate).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (row) => <StatusBadge status={row.urgency} size="sm" />,
    },
    {
      key: "submissionDate",
      label: "Submission Date",
      sortable: true,
      sortKey: "createdAt",
      render: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {row.createdAt ? String(row.createdAt).split("T")[0] : "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setSelectedRequest(row)}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="View Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {row.status === "PENDING" && (
            <button
              onClick={() =>
                setReviewModal({
                  isOpen: true,
                  request: row,
                  decision: "APPROVE",
                  approvedQuantity: row.items?.[0]?.quantity?.toString() || "1",
                  reason: "",
                  comments: "",
                })
              }
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Review
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Page Header */}
      <PageHeader
        title="Material Requests"
        subtitle="Review, approve, modify, and authorize material requisitions submitted by Site Engineers"
        badge={
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-cyan-400 border border-blue-200 dark:border-blue-900/60 font-bold">
            Approval Authority
          </span>
        }
        actions={
          <button
            onClick={fetchRequests}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
          >
            <span>Refresh Requests</span>
          </button>
        }
      />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800"
              : "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800"
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-xs underline ml-3">
            Dismiss
          </button>
        </div>
      )}

      {/* Top 4 Statistics Cards (Part 2.F) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatisticsCard
          title="Total Requests"
          value={statistics.total}
          subtitle="All requisitions"
          icon={Package}
          color="blue"
          onClick={() => setStatusFilter("ALL")}
          active={statusFilter === "ALL"}
        />
        <StatisticsCard
          title="Pending Approval"
          value={statistics.pending}
          subtitle="Awaiting PM review"
          icon={Clock}
          color={statistics.pending > 0 ? "amber" : "slate"}
          onClick={() => setStatusFilter("PENDING")}
          active={statusFilter === "PENDING"}
        />
        <StatisticsCard
          title="Approved"
          value={statistics.approved}
          subtitle="Authorized for site"
          icon={CheckCircle2}
          color="emerald"
          onClick={() => setStatusFilter("APPROVED")}
          active={statusFilter === "APPROVED"}
        />
        <StatisticsCard
          title="Rejected"
          value={statistics.rejected}
          subtitle="Declined requests"
          icon={XCircle}
          color={statistics.rejected > 0 ? "rose" : "slate"}
          onClick={() => setStatusFilter("REJECTED")}
          active={statusFilter === "REJECTED"}
        />
      </div>

      {/* Material Requests Table */}
      <DataTable
        title="Material Requisitions Ledger"
        subtitle="Manage materials requested from active construction sites with decision tracking"
        columns={columns}
        data={requests}
        loading={loading}
        error={error}
        onRetry={fetchRequests}
        searchPlaceholder="Search by request ID, material name, or engineer..."
        searchFields={["requestNumber", "requestedMaterials", "requestedBy.fullName"]}
        filters={[
          {
            id: "project",
            label: "Filter Project",
            value: selectedProjectId,
            options: [
              { value: "ALL", label: "All Projects" },
              ...projects.map((p) => ({ value: p.id, label: p.projectName })),
            ],
            onChange: (val) => setSelectedProjectId(val),
          },
          {
            id: "status",
            label: "Filter Status",
            value: statusFilter,
            options: [
              { value: "ALL", label: "All Statuses" },
              { value: "PENDING", label: "Pending" },
              { value: "APPROVED", label: "Approved" },
              { value: "PARTIALLY_APPROVED", label: "Partially Approved" },
              { value: "CHANGES_REQUESTED", label: "Changes Requested" },
              { value: "REJECTED", label: "Rejected" },
            ],
            onChange: (val) => setStatusFilter(val),
          },
          {
            id: "urgency",
            label: "Filter Priority",
            value: urgencyFilter,
            options: [
              { value: "ALL", label: "All Priorities" },
              { value: "LOW", label: "Low" },
              { value: "NORMAL", label: "Normal" },
              { value: "HIGH", label: "High" },
              { value: "EMERGENCY", label: "Emergency" },
            ],
            onChange: (val) => setUrgencyFilter(val),
          },
        ]}
      />

      {/* Request Details Drawer */}
      <DetailDrawer
        isOpen={Boolean(selectedRequest)}
        onClose={() => setSelectedRequest(null)}
        title={selectedRequest?.requestNumber || "Material Request Details"}
        subtitle={`Project: ${selectedRequest?.project?.projectName || "Construction Project"}`}
        badge={<StatusBadge status={selectedRequest?.status} />}
        actions={
          selectedRequest?.status === "PENDING" && (
            <button
              onClick={() => {
                const r = selectedRequest;
                setSelectedRequest(null);
                setReviewModal({
                  isOpen: true,
                  request: r,
                  decision: "APPROVE",
                  approvedQuantity: r.items?.[0]?.quantity?.toString() || "1",
                  reason: "",
                  comments: "",
                });
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              Make Decision
            </button>
          )
        }
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              <div>
                <span className="text-[11px] text-slate-400 block">Requesting Site Engineer</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedRequest.requestedBy?.fullName || "Site Engineer"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Required Date</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedRequest.requiredDate ? String(selectedRequest.requiredDate).split("T")[0] : "—"}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Priority</span>
                <StatusBadge status={selectedRequest.urgency} size="sm" />
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">Estimated Cost</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {selectedRequest.totalEstimatedCost
                    ? `ETB ${Number(selectedRequest.totalEstimatedCost).toLocaleString()}`
                    : "—"}
                </span>
              </div>
            </div>

            {/* Requested Materials Table */}
            <div>
              <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-2">
                Requested Items ({selectedRequest.items?.length || 1})
              </h5>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-xl overflow-hidden">
                {(selectedRequest.items || []).map((it, idx) => (
                  <div key={it.id || idx} className="p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {it.itemName || it.materialName || "Material Item"}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Requested: {it.quantity} {it.unit || "PCS"}
                      </div>
                    </div>
                    {it.approvedQuantity !== null && it.approvedQuantity !== undefined && (
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Approved</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          {it.approvedQuantity} {it.unit || "PCS"}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Justification */}
            {selectedRequest.justification && (
              <div>
                <h5 className="font-bold text-slate-900 dark:text-white text-xs mb-1">
                  Reason for Request / Justification
                </h5>
                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                  {selectedRequest.justification}
                </p>
              </div>
            )}

            {/* Review Notes / PM Feedback */}
            {selectedRequest.reviewNotes && (
              <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40">
                <h5 className="font-bold text-blue-900 dark:text-blue-300 text-xs mb-1">
                  Project Manager Decision Notes
                </h5>
                <p className="text-blue-800 dark:text-blue-300 text-xs">
                  {selectedRequest.reviewNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </DetailDrawer>

      {/* Material Request Review Form Modal (Part 2.F) */}
      <CreateEditModal
        isOpen={reviewModal.isOpen}
        onClose={() => setReviewModal((prev) => ({ ...prev, isOpen: false }))}
        title="Review Material Request"
        subtitle={`Request #${reviewModal.request?.requestNumber || reviewModal.request?.id?.substring(0, 8)} - ${reviewModal.request?.project?.projectName}`}
        submitLabel="Record Decision"
        submitting={submittingReview}
        onSubmit={handleReviewSubmit}
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Requested Materials
            </span>
            <p className="font-semibold text-slate-900 dark:text-white">
              {reviewModal.request?.items?.map((it) => `${it.quantity} ${it.unit} ${it.itemName || ""}`).join(", ") ||
                reviewModal.request?.requestedMaterials}
            </p>
            {reviewModal.request?.justification && (
              <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-1">
                Reason: {reviewModal.request.justification}
              </p>
            )}
          </div>

          <FormField label="Decision" required>
            <select
              value={reviewModal.decision}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, decision: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
            >
              <option value="APPROVE">Approve Full Request</option>
              <option value="PARTIAL_APPROVE">Partially Approve</option>
              <option value="REQUEST_CHANGES">Request Modification</option>
              <option value="REJECT">Reject Request</option>
            </select>
          </FormField>

          {reviewModal.decision === "PARTIAL_APPROVE" && (
            <FormField
              label="Approved Quantity"
              required
              helperText={`Requested quantity: ${reviewModal.request?.items?.[0]?.quantity || 1}. Approved quantity cannot exceed this.`}
            >
              <input
                type="number"
                step="any"
                min="0.01"
                max={Number(reviewModal.request?.items?.[0]?.quantity || 999999)}
                value={reviewModal.approvedQuantity}
                onChange={(e) =>
                  setReviewModal((prev) => ({
                    ...prev,
                    approvedQuantity: e.target.value,
                  }))
                }
                placeholder="Enter approved quantity"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold"
              />
            </FormField>
          )}

          <FormField label="Decision Reason" required>
            <input
              type="text"
              value={reviewModal.reason}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="e.g. Approved based on BOQ allowance and excavation schedule"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>

          <FormField label="Comments / Instructions for Site Engineer">
            <textarea
              rows={3}
              value={reviewModal.comments}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, comments: e.target.value }))
              }
              placeholder="Add technical instructions, staging site location, or reasons for adjustment..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </FormField>
        </div>
      </CreateEditModal>
    </div>
  );
}
