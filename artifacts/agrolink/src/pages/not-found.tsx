import { Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button, PageTransition } from "@/components/ui/design-system";

export default function NotFound() {
  return (
    <AppLayout>
      <PageTransition className="flex flex-col items-center justify-center py-32 text-center">
        <h1 className="text-9xl font-bold text-muted mb-4">404</h1>
        <h2 className="text-3xl font-bold mb-4">გვერდი ვერ მოიძებნა</h2>
        <p className="text-muted-foreground mb-8 max-w-md">
          სამწუხაროდ, გვერდი რომელსაც ეძებთ არ არსებობს ან გადატანილია.
        </p>
        <Link href="/">
          <Button size="lg">მთავარ გვერდზე დაბრუნება</Button>
        </Link>
      </PageTransition>
    </AppLayout>
  );
}
