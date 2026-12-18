import { InventoryItem } from "./models/InventoryItem.js";
import { Provider } from "./models/Provider.js";
import { SOSRequest } from "./models/SOSRequest.js";

export const SEED_PROVIDERS = [
  { provider_id: "fac-hingna-04", name: "Verified MIDC Unit #04 (Packaging)", provider_type: "factory", cluster: "Hingna MIDC", lat: 21.124, lng: 78.991, trust_score: 4.9 },
  { provider_id: "dlr-nagpur-01", name: "Nagpur Bearing House, Hingna Road", provider_type: "dealer", cluster: "Hingna MIDC", lat: 21.1325, lng: 79.002, trust_score: 4.8 },
  { provider_id: "fac-hingna-09", name: "Verified MIDC Unit #09 (Auto Ancillary)", provider_type: "factory", cluster: "Hingna MIDC", lat: 21.111, lng: 78.976, trust_score: 4.7 },
  { provider_id: "dlr-hingna-02", name: "Vidarbha Industrial Spares", provider_type: "dealer", cluster: "Hingna MIDC", lat: 21.1195, lng: 78.9965, trust_score: 4.6 },
  { provider_id: "fac-mihan-02", name: "Verified MIHAN Unit #02 (Pharma)", provider_type: "factory", cluster: "MIHAN", lat: 21.058, lng: 79.048, trust_score: 4.9 },
  { provider_id: "rep-hingna-03", name: "MIDC Pneumatics & Controls", provider_type: "repair", cluster: "Hingna MIDC", lat: 21.121, lng: 78.989, trust_score: 4.5 },
];

export const SEED_INVENTORY = [
  { provider_id: "fac-hingna-04", raw_text: "skf 6205-2rs sealed", part_name: "Deep Groove Ball Bearing", part_code: "6205-2RS", brand: "SKF", specs: "25x52x15mm, Double Rubber Sealed", qty: 4, condition: "new", allow_borrow: true, price: 620 },
  { provider_id: "dlr-nagpur-01", raw_text: "fag 6205-2rsr", part_name: "Deep Groove Ball Bearing", part_code: "6205-2RSR", brand: "FAG", specs: "25x52x15mm, Double Lip Seal", qty: 12, condition: "new", allow_borrow: false, price: 650 },
  { provider_id: "fac-hingna-09", raw_text: "ntn 6205llu", part_name: "Deep Groove Ball Bearing", part_code: "6205LLU", brand: "NTN", specs: "25x52x15mm, Contact Seal", qty: 2, condition: "new", allow_borrow: true, price: 610 },
  { provider_id: "dlr-hingna-02", raw_text: "fenner v belt b52", part_name: "Industrial V-Belt", part_code: "B-52", brand: "Fenner", specs: "B-Section, 52 inch", qty: 10, condition: "new", allow_borrow: false, price: 480 },
  { provider_id: "fac-mihan-02", raw_text: "omron e2e-x5me1 24v", part_name: "Inductive Proximity Sensor", part_code: "E2E-X5ME1", brand: "Omron", specs: "M12, 24V DC, NPN NO", qty: 3, condition: "new", allow_borrow: true, price: 1450 },
  { provider_id: "rep-hingna-03", raw_text: "smc 2w-160-15 valve", part_name: "2-Way Brass Solenoid Valve", part_code: "2W-160-15", brand: "SMC", specs: "1/2 inch BSP, 24V DC", qty: 2, condition: "new", allow_borrow: false, price: 1850 },
];

export const SEED_SOS = [
  {
    sos_id: "SOS-101",
    requester_id: "fac-hingna-04",
    requester_name: "Hingna Packaging (Unit #04)",
    cluster: "Hingna MIDC",
    input_text: "Line stopped urgent need SKF 6205-2RS bearing",
    part_name: "Deep Groove Ball Bearing",
    part_code: "6205-2RS",
    brand: "SKF",
    specs: "25x52x15mm, Double Rubber Sealed",
    equivalents: ["FAG 6205-2RSR", "NTN 6205LLU"],
    urgency: "critical",
    status: "open",
    offers: [],
  },
];

export async function seedMongoIfEmpty() {
  const count = await Provider.countDocuments();
  if (count === 0) {
    await Provider.insertMany(SEED_PROVIDERS);
    await InventoryItem.insertMany(SEED_INVENTORY);
    await SOSRequest.insertMany(SEED_SOS);
    console.log("Seeded MongoDB with Hingna MIDC & MIHAN data.");
  }
}
