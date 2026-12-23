import { Component, Suspense, type ReactNode } from "react";

/**
 * A part of a page that is read on its own, behind the frame of what is coming.
 *
 * One that cannot be read is not there, and costs the page nothing else.
 */
export function Part({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <Missing>
      <Suspense fallback={fallback}>{children}</Suspense>
    </Missing>
  );
}

class Missing extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
