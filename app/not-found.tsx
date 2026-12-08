import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell not-found">
      <h1>Lost in the snow.</h1>
      <p>The page you were looking for does not exist.</p>
      <Link href="/shop" className="button button-solid">
        Back to the collection
      </Link>
    </div>
  );
}
