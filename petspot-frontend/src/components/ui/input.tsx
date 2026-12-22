import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-md border-2 border-black bg-white px-3 py-2 text-sm font-medium text-black transition-all outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] placeholder:text-neutral-500 focus:border-black focus:ring-2 focus:ring-black focus:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:opacity-50 dark:bg-neutral-900 dark:text-white dark:border-white dark:shadow-[2px_2px_0px_0px_rgba(255,255,255,1)] dark:placeholder:text-neutral-400 dark:focus:ring-white",
        className
      )}
      {...props}
    />
  )
}

export { Input }

