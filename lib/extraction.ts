import { axiosInstance } from "./axiosInstance";

export interface ExtractedBill {
  vendorName: string | null;
  vendorGstin: string | null;
  billNumber: string | null;
  description: string | null;
  taxableAmount: number | null;
  gstRate: number | null;
  gstAmount: number | null;
  total: number | null;
  billDate: string | null;
  dueDate: string | null;
  isForeign: boolean;
  currency: string | null;
}

export const extractBillFromFile = async (
  file: File,
  businessId: string,
): Promise<ExtractedBill> => {
  const formData = new FormData();
  formData.append("file", file);
  const res = await axiosInstance.post<{ extracted: ExtractedBill }>(
    "/api/extract/bill",
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      // In the query string, not the form: the server checks access to the
      // business before it reads the uploaded file.
      params: { businessId },
    },
  );
  return res.data.extracted;
};
