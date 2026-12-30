import BrowseExperience from "@/components/BrowseExperience";

// The homepage IS the browse page — rendered at the root so the URL stays at
// nestco.ai (no /browse suffix). Logged-out visitors see filters and a count,
// and log in on this page to see listings.
export default function Home() {
  return <BrowseExperience />;
}
