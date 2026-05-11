export async function POST(req: Request) {
  const body = await req.json();
  const res = await fetch("http://127.0.0.1:5000/api/music/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return Response.json(data, { status: res.status });
}

export async function DELETE(req: Request) {
  const body = await req.json();
  const res = await fetch("http://127.0.0.1:5000/api/music/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return Response.json(data, { status: res.status });
}
