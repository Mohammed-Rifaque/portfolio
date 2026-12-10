"use client";

/** Last-resort error page if a root layout itself fails. Plain styles: the app CSS may not have loaded. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, background: "#0f1012", color: "#edeae4" }}>
        <div role="alert" style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
          <p lang="ar" dir="rtl" style={{ opacity: 0.7 }}>حدث خطأ ما</p>
          <button onClick={reset} style={{ marginTop: 16, padding: "10px 20px", borderRadius: 999, border: 0, background: "#d9bc82", color: "#0f1012", fontWeight: 600, cursor: "pointer" }}>
            Try again · حاول مرة أخرى
          </button>
        </div>
      </body>
    </html>
  );
}
