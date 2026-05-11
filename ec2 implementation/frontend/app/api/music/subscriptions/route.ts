export async function GET(req: Request) {
  const res = await fetch("http://127.0.0.1:5000/api/music/subscriptions", {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });
  const data = await res.json();
  return Response.json(data, { status: res.status });
}