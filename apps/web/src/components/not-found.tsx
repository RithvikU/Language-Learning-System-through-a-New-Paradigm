import { Button } from "@mh/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@mh/ui/components/empty";
import { Link } from "@tanstack/react-router";
import { CompassIcon } from "lucide-react";

export function NotFound() {
  return (
    <Empty className="mx-auto my-16 max-w-md">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CompassIcon />
        </EmptyMedia>
        <EmptyTitle>Page not found</EmptyTitle>
        <EmptyDescription>There&apos;s nothing at this address.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button nativeButton={false} render={<Link to="/" />}>
          Go back
        </Button>
      </EmptyContent>
    </Empty>
  );
}
