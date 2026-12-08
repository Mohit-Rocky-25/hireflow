// ============================================================
// Landing-page company strip: the first 24 companies of the careers catalogue.
// Kept as a small static list so the home page does not download the 4 MB
// careers dataset. landingCompanies.test.ts fails if it drifts from the catalogue.
// ============================================================

export interface LandingCompany {
  id: string;
  name: string;
}

export const LANDING_TOP_COMPANIES: readonly LandingCompany[] = [
  { id: "google", name: "Google India" },
  { id: "microsoft", name: "Microsoft India" },
  { id: "amazon", name: "Amazon India" },
  { id: "meta", name: "Meta India" },
  { id: "apple", name: "Apple India" },
  { id: "uber", name: "Uber India" },
  { id: "atlassian", name: "Atlassian India" },
  { id: "adobe", name: "Adobe India" },
  { id: "salesforce", name: "Salesforce India" },
  { id: "oracle", name: "Oracle India (OCI)" },
  { id: "intel", name: "Intel India" },
  { id: "nvidia", name: "NVIDIA India" },
  { id: "qualcomm", name: "Qualcomm India" },
  { id: "cisco", name: "Cisco Systems India" },
  { id: "linkedin", name: "LinkedIn India" },
  { id: "netflix", name: "Netflix India" },
  { id: "flipkart", name: "Flipkart" },
  { id: "swiggy", name: "Swiggy" },
  { id: "zomato", name: "Zomato" },
  { id: "razorpay", name: "Razorpay" },
  { id: "zoho", name: "Zoho" },
  { id: "phonepe", name: "PhonePe" },
  { id: "paytm", name: "Paytm (One97)" },
  { id: "cred", name: "CRED" },
];
