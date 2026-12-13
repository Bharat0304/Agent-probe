import { Link } from "react-router";
import { Button, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="grid h-dvh place-items-center px-6 text-center">
      <div className="space-y-5">
        <Logo className="justify-center" />
        <div className="text-7xl font-light tracking-tight text-faint">404</div>
        <p className="text-muted">That page doesn't exist.</p>
        <Link to="/"><Button variant="secondary">Back home</Button></Link>
      </div>
    </div>
  );
}
