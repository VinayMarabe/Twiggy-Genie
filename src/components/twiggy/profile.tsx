import { useState } from "react";
import { Leaf, MapPin, ShieldCheck, Wallet, ChevronDown, Check } from "lucide-react";
import { useApp } from "@/lib/store";
import { allergens, cities, type Profile, type Diet } from "@/lib/api";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
export const dietLabels: Record<Diet, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-veg",
};
export function ProfileFields({
  value,
  onChange,
  section = "all",
}: {
  value: Profile;
  onChange: (p: Profile) => void;
  section?: "all" | "diet" | "allergens" | "address" | "taste";
}) {
  const [custom, setCustom] = useState("");
  return (
    <div className="profile-fields">
      {(section === "all" || section === "diet") && (
        <section>
          <label className="field-label">Your dietary preference</label>
          <div className="diet-grid">
            {(Object.keys(dietLabels) as Diet[]).map((d) => (
              <button
                type="button"
                key={d}
                className={`diet-option ${value.diet === d ? "selected" : ""}`}
                onClick={() => onChange({ ...value, diet: d })}
              >
                <span>
                  {d === "veg" ? "🥦" : d === "jain" ? "🌱" : d === "eggetarian" ? "🥚" : "🍗"}
                </span>
                {dietLabels[d]}
                {value.diet === d && <Check size={16} />}
              </button>
            ))}
          </div>
        </section>
      )}
      {(section === "all" || section === "allergens") && (
        <section>
          <label className="field-label">Allergens to avoid</label>
          <p className="small muted">We’ll keep these out of your recommendations.</p>
          <div className="allergen-grid">
            {[...new Set([...allergens, ...value.allergens])].map((a) => (
              <button
                type="button"
                key={a}
                className={`chip ${value.allergens.includes(a) ? "selected" : ""}`}
                onClick={() =>
                  onChange({
                    ...value,
                    preferences: { ...value.preferences, allergensConfirmed: true },
                    allergens: value.allergens.includes(a)
                      ? value.allergens.filter((x) => x !== a)
                      : [...value.allergens, a],
                  })
                }
              >
                {value.allergens.includes(a) && <Check size={13} />} {a}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`chip ${value.preferences.allergensConfirmed && value.allergens.length === 0 ? "selected" : ""}`}
            onClick={() => onChange({ ...value, allergens: [], preferences: { ...value.preferences, allergensConfirmed: true } })}
          >
            No allergies
          </button>
          <form
            className="custom-allergen"
            onSubmit={(e) => {
              e.preventDefault();
              if (custom.trim())
                onChange({
                  ...value,
                  preferences: { ...value.preferences, allergensConfirmed: true },
                  allergens: [...new Set([...value.allergens, custom.trim().toLowerCase()])],
                });
              setCustom("");
            }}
          >
            <input
              aria-label="Custom allergen"
              placeholder="Another allergen…"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button className="secondary" type="submit">
              Add
            </button>
          </form>
        </section>
      )}
      {(section === "all" || section === "address") && (
        <section>
          <label className="field-label" htmlFor="city">
            Delivery city
          </label>
          <Select value={value.city} onValueChange={(city) => onChange({ ...value, city })}>
            <SelectTrigger id="city">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="field-label" htmlFor="address">
            Delivery address
          </label>
          <textarea
            id="address"
            value={value.address}
            onChange={(e) => onChange({ ...value, address: e.target.value })}
            placeholder="House, street and neighbourhood"
          />
          <div className="budget-label">
            <label className="field-label">Your usual budget</label>
            <strong>₹{value.budget}</strong>
          </div>
          <Slider
            aria-label="Default budget"
            min={100}
            max={2000}
            step={50}
            value={[value.budget]}
            onValueChange={(values) => onChange({ ...value, budget: values[0] ?? 500 })}
          />
          <div className="between small muted">
            <span>₹100</span>
            <span>₹2,000</span>
          </div>
        </section>
      )}
      {(section === "all" || section === "taste") && (
        <section>
          <label className="field-label">How spicy do you like it?</label>
          <div className="diet-grid">
            {(["mild", "medium", "hot"] as const).map((spice) => (
              <button
                type="button"
                key={spice}
                className={`diet-option ${value.preferences.spice === spice ? "selected" : ""}`}
                onClick={() => onChange({ ...value, preferences: { ...value.preferences, spice } })}
              >
                {spice[0]?.toUpperCase()}{spice.slice(1)}
              </button>
            ))}
          </div>
          <label className="field-label">Favourite cuisines</label>
          <div className="allergen-grid">
            {["South Indian", "North Indian", "Biryani", "Chinese", "Street food", "Desserts"].map((cuisine) => {
              const selected = value.preferences.cuisines.includes(cuisine);
              return <button type="button" key={cuisine} className={`chip ${selected ? "selected" : ""}`} onClick={() => onChange({ ...value, preferences: { ...value.preferences, cuisines: selected ? value.preferences.cuisines.filter((item) => item !== cuisine) : [...value.preferences.cuisines, cuisine] } })}>{cuisine}</button>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
export function ProfileStrip() {
  const profile = useApp((s) => s.profile);
  const save = useApp((s) => s.saveProfile);
  return (
    <div className="profile-strip">
      <span className="strip-label">Made for you</span>
      {[
        {
          icon: Leaf,
          label: profile.diet === "veg" ? "Veg" : dietLabels[profile.diet],
          section: "diet" as const,
        },
        {
          icon: ShieldCheck,
          label: profile.allergens.length ? `No ${profile.allergens[0]}` : "No allergens",
          section: "allergens" as const,
        },
        { icon: Wallet, label: `₹${profile.budget}`, section: "address" as const },
        { icon: MapPin, label: profile.city, section: "address" as const },
      ].map(({ icon: Icon, label, section }, i) => (
        <Popover key={i}>
          <PopoverTrigger asChild>
            <button className={`profile-chip ${i < 2 ? "safe-chip" : ""}`}>
              <Icon size={13} />
              {label}
              <ChevronDown size={11} />
            </button>
          </PopoverTrigger>
          <PopoverContent className="profile-popover">
            <h3>Make it yours</h3>
            <ProfileFields section={section} value={profile} onChange={(p) => void save(p)} />
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}
