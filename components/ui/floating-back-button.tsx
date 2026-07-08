"use client";

import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";

type FloatingBackButtonProps = {
  onClick: () => void;
  label?: string;
};

export function FloatingBackButton({ onClick, label = "Back" }: FloatingBackButtonProps) {
  return (
    <div className="fixed left-3 top-3 z-40 sm:left-5 sm:top-5">
      <Button
        type="button"
        variant="outline"
        className="rounded-full border-blue-200 bg-white/95 shadow-md backdrop-blur"
        onClick={onClick}
      >
        <ArrowLeft className="h-4 w-4" /> {label}
      </Button>
    </div>
  );
}
