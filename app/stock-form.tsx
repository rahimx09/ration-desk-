"use client";

import { useActionState } from "react";
import { addStockAction, type StockFormState } from "./actions";
import { ITEMS } from "@/lib/ration-desk";

const initialState: StockFormState = { kind: "idle", message: "" };

export function StockForm() {
  const [state, formAction, pending] = useActionState(addStockAction, initialState);

  return (
    <form action={formAction} className="stock-form">
      <label>
        Stock item
        <select name="item" defaultValue="" required>
          <option value="" disabled>
            Choose an item
          </option>
          {ITEMS.map((item) => (
            <option value={item} key={item}>
              {item}
            </option>
          ))}
        </select>
      </label>

      <label>
        Quantity to add
        <input name="quantity" type="number" min="1" step="1" required />
      </label>

      <button type="submit" disabled={pending}>
        {pending ? "Adding stock..." : "Add stock"}
      </button>

      {state.message && (
        <p
          className={state.kind === "error" ? "form-message error" : "form-message success"}
          role={state.kind === "error" ? "alert" : "status"}
          aria-live={state.kind === "error" ? "assertive" : "polite"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
