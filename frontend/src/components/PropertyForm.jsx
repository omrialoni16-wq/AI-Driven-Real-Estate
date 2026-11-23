import { useId, useState } from "react";
import { PROPERTY_TYPES } from "@shared/constants";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY_PROPERTY = {
  street: "",
  city: "",
  price: "",
  rooms: "",
  floor: "",
  size: "",
  type: PROPERTY_TYPES[0],
  img: "",
};

function Field({ id, label, ...inputProps }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} required {...inputProps} />
    </div>
  );
}

// The add and edit dialogs. Without `property` it starts empty.
const PropertyForm = ({ property, submitLabel, onSubmit, onCancel }) => {
  const id = useId();
  const [formData, setFormData] = useState(() =>
    Object.fromEntries(
      Object.entries(EMPTY_PROPERTY).map(([key, empty]) => [key, property?.[key] ?? empty]),
    ),
  );

  const fieldProps = (name) => ({
    id: `${id}-${name}`,
    name,
    value: formData[name],
    onChange: (e) => setFormData((prev) => ({ ...prev, [name]: e.target.value })),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Field label="רחוב" type="text" placeholder="לדוגמה: הרצל 12" {...fieldProps("street")} />
      <Field label="עיר" type="text" placeholder="לדוגמה: תל אביב" {...fieldProps("city")} />
      <Field label="מחיר (₪)" type="number" min="0" placeholder="1500000" {...fieldProps("price")} />

      <div className="grid grid-cols-3 gap-3">
        <Field label="חדרים" type="number" min="0" step="0.5" placeholder="3" {...fieldProps("rooms")} />
        <Field label="קומה" type="number" min="-1" placeholder="2" {...fieldProps("floor")} />
        <Field label="שטח (מ״ר)" type="number" min="0" placeholder="90" {...fieldProps("size")} />
      </div>

      <div className="grid gap-2">
        <Label>סוג נכס</Label>
        <Select
          value={formData.type}
          onValueChange={(type) => setFormData((prev) => ({ ...prev, type }))}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PROPERTY_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Field label="קישור לתמונה" type="text" dir="ltr" placeholder="https://…" {...fieldProps("img")} />

      <div className="mt-2 flex gap-3">
        <Button type="submit" size="lg" className="flex-1">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" size="lg" variant="outline" className="flex-1" onClick={onCancel}>
            ביטול
          </Button>
        )}
      </div>
    </form>
  );
};

export default PropertyForm;
