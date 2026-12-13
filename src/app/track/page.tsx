import { TrackForm } from "@/components/TrackForm";

export const metadata = { title: "Track order" };

export default function Track() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-2xl font-semibold">Track your order</h1>
      <TrackForm />
    </div>
  );
}
