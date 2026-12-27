"use client";

// Opens the browser's print window; "Save as PDF" there makes a PDF of the guide.
export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="min-h-11 rounded-lg bg-night px-4 font-semibold text-cream hover:bg-night-2">
      Print or save as PDF
    </button>
  );
}
