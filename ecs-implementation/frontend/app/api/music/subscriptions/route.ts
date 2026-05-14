export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const flaskUrl = process.env.FLASK_URL ?? 'http://127.0.0.1:5000';
  
  const res = await fetch(
    `${flaskUrl}/api/music/subscriptions?${searchParams.toString()}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    }
  );
  const data = await res.json();
  return Response.json(data, { status: res.status });
}