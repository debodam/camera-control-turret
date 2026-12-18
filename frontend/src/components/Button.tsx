import type { ComponentProps } from "react";

interface ButtonProps extends ComponentProps<"button"> {
  primary?: boolean;
}

export function Button({ primary = false, ...props }: ButtonProps) {
  return (
    <button type="button" className={primary ? "button button-primary" : "button"} {...props} />
  );
}
