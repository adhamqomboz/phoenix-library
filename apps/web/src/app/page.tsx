import { ApiStatus } from "./api-status";

export default function HomePage() {
  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "64px 16px", textAlign: "center" }}>
      <h1 style={{ fontSize: 40, marginBottom: 8 }}>مكتبة العنقاء</h1>
      <p style={{ opacity: 0.8, marginTop: 0 }}>Phoenix Library — قيد الإنشاء</p>
      <ApiStatus />
    </main>
  );
}
