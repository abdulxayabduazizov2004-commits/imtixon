import type { InputHTMLAttributes } from "react";
import { formatPhoneInput } from "../lib/format";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (v: string) => void;
};

export function PhoneInput({ value, onChange, ...rest }: Props) {
  return (
    <input
      {...rest}
      className="input"
      type="tel"
      inputMode="tel"
      autoComplete="tel"
      placeholder="+998 90 123 45 67"
      value={value}
      onChange={(e) => onChange(formatPhoneInput(e.target.value))}
      onFocus={(e) => {
        if (!value) onChange("+998 ");
        rest.onFocus?.(e);
      }}
    />
  );
}
