import { useEffect } from "react";
import { useRouter } from "next/router";

// Comments page merged into Posts — redirect transparently
export default function CommentsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/posts"); }, []);
  return null;
}
