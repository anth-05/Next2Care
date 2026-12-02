import { Schema } from "mongoose";
import { defineModel, STRICT, type Id } from "./_util";

export interface IDepartment {
  _id: Id;
  name: string;
  address: string;
  /** Practical arrival info only (entrance, parking). No work instructions (B-DBA-5). */
  arrivalInfo: string;
  contactName: string;
  contactPhone: string;
  active: boolean;
}

export interface IInstitution {
  _id: Id;
  name: string;
  city: string;
  /** Optional maximum rate this institution accepts, in cents. */
  maxRateCents?: number | null;
  active: boolean;
  departments: IDepartment[];
  createdAt: Date;
  updatedAt: Date;
}

const DepartmentSchema = new Schema<IDepartment>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    address: { type: String, trim: true, maxlength: 160, default: "" },
    arrivalInfo: { type: String, trim: true, maxlength: 300, default: "" },
    contactName: { type: String, trim: true, maxlength: 80, default: "" },
    contactPhone: { type: String, trim: true, maxlength: 30, default: "" },
    active: { type: Boolean, default: true },
  },
  { ...STRICT },
);

const InstitutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    city: { type: String, trim: true, maxlength: 60, default: "" },
    maxRateCents: { type: Number, min: 0, default: null, validate: (v: number | null) => v === null || Number.isInteger(v) },
    active: { type: Boolean, default: true },
    departments: { type: [DepartmentSchema], default: [] },
  },
  { ...STRICT, timestamps: true },
);
InstitutionSchema.index({ active: 1, name: 1 });

export const Institution = defineModel<IInstitution>("Institution", InstitutionSchema, "institutions");
