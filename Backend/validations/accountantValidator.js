import { z } from "zod";

const validateSchema = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body || {});
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return res.status(400).json({
      success: false,
      message: firstIssue?.message || "Invalid request payload",
      field: firstIssue?.path?.join(".") || undefined,
    });
  }
  req.body = { ...(req.body || {}), ...result.data };
  return next();
};

const nonEmptyStr = (label) =>
  z.string({ required_error: `${label} is required` }).trim().min(1, `${label} is required`);

const positiveNum = (label) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a valid number` })
    .finite(`${label} must be a finite number`)
    .positive(`${label} must be greater than zero`);

const nonNegativeNum = (label) =>
  z.coerce
    .number({ invalid_type_error: `${label} must be a valid number` })
    .finite(`${label} must be a finite number`)
    .min(0, `${label} cannot be negative`);

export const validateCreateBudget = validateSchema(
  z
    .object({
      projectId: nonEmptyStr("Project ID"),
      category: nonEmptyStr("Category"),
      allocatedAmount: nonNegativeNum("Allocated amount"),
      revisedAmount: nonNegativeNum("Revised amount").nullable().optional(),
      revisionReason: z.string().trim().optional().nullable(),
      fiscalPeriod: z.string().trim().optional(),
      updateProjectBudget: z.boolean().optional(),
    })
    .passthrough()
);

export const validateUpdateProjectBudget = validateSchema(
  z
    .object({
      budget: nonNegativeNum("Allocated budget"),
      reason: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validateReviewBudgetAdjustment = validateSchema(
  z
    .object({
      status: z.enum(["APPROVED", "REJECTED"], {
        errorMap: () => ({ message: "Status must be APPROVED or REJECTED" }),
      }),
      reviewComment: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validateCreateExpense = validateSchema(
  z
    .object({
      projectId: nonEmptyStr("Project ID"),
      category: nonEmptyStr("Category"),
      amount: positiveNum("Amount"),
      description: z.string().trim().optional().nullable(),
      expenseDate: z.string().optional().nullable(),
      referenceNumber: z.string().trim().optional().nullable(),
      payee: z.string().trim().optional().nullable(),
      paymentMethod: z.string().trim().optional(),
    })
    .passthrough()
);

export const validateReviewExpense = validateSchema(
  z
    .object({
      approvalStatus: z.enum(["APPROVED", "REJECTED", "POSTED"], {
        errorMap: () => ({ message: "Approval status must be APPROVED, REJECTED, or POSTED" }),
      }),
      notes: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validateRecordExpensePayment = validateSchema(
  z
    .object({
      paymentMethod: z.string().trim().min(1, "Payment method is required").optional(),
      paymentDate: z.string().trim().min(1, "Payment date is required").optional(),
      referenceNumber: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validatePostLaborCost = validateSchema(
  z
    .object({
      projectId: nonEmptyStr("Project ID"),
      date: nonEmptyStr("Attendance date"),
      authorizedAmount: positiveNum("Authorized amount").optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validateConfirmLaborPayment = validateSchema(
  z
    .object({
      projectId: nonEmptyStr("Project ID"),
      workerType: z.enum(["PERMANENT", "DAILY", "CONTRACTUAL"], {
        errorMap: () => ({ message: "Worker type must be PERMANENT, DAILY, or CONTRACTUAL" }),
      }),
      paymentDate: nonEmptyStr("Payment date"),
      paymentMethod: z.string().trim().optional(),
      referenceNumber: z.string().trim().optional().nullable(),
      items: z.array(z.object({}).passthrough()).min(1, "At least one worker must be selected for payment"),
    })
    .passthrough()
);

export const validateCreateInvoice = validateSchema(
  z
    .object({
      invoiceNumber: nonEmptyStr("Invoice number"),
      supplierId: nonEmptyStr("Supplier"),
      projectId: nonEmptyStr("Project"),
      totalAmount: positiveNum("Total amount"),
      subtotal: nonNegativeNum("Subtotal").optional().nullable(),
      taxAmount: nonNegativeNum("Tax amount").optional().nullable(),
      issueDate: z.string().optional().nullable(),
      dueDate: z.string().optional().nullable(),
      paymentTerms: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validatePayInvoice = validateSchema(
  z
    .object({
      amount: positiveNum("Payment amount"),
      paymentMethod: z.string().trim().optional(),
      referenceNumber: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    })
    .passthrough()
);

export const validateRecordMaterialCost = validateSchema(
  z
    .object({
      projectId: nonEmptyStr("Project ID"),
      amount: positiveNum("Amount"),
      description: z.string().trim().optional().nullable(),
      payee: z.string().trim().optional().nullable(),
      receiptNumber: z.string().trim().optional().nullable(),
      paymentMethod: z.string().trim().optional(),
    })
    .passthrough()
);
