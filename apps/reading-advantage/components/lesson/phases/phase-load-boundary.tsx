"use client";

import React from "react";
import { Button } from "@/components/ui/button";

/** Props of the phase load boundary. */
interface PhaseLoadBoundaryProps {
  /** The phase content that the boundary protects. */
  children: React.ReactNode;
  /** Called by the reload button. The default reloads the page. */
  onReload?: () => void;
}

/** State of the phase load boundary. */
interface PhaseLoadBoundaryState {
  /** True after a child threw during render, for example a failed chunk load. */
  hasError: boolean;
}

/**
 * Catches a render error of a lazy lesson phase, such as a failed chunk load,
 * and shows recovery content with a reload button.
 */
export class PhaseLoadBoundary extends React.Component<
  PhaseLoadBoundaryProps,
  PhaseLoadBoundaryState
> {
  state: PhaseLoadBoundaryState = { hasError: false };

  /**
   * Switches the boundary to its error state.
   * @returns The new state.
   */
  static getDerivedStateFromError(): PhaseLoadBoundaryState {
    return { hasError: true };
  }

  /**
   * Logs the error that the boundary caught.
   * @param error The error that a child threw.
   */
  componentDidCatch(error: Error) {
    console.error("Lesson phase failed to render:", error.message);
  }

  /** Calls the `onReload` prop, or reloads the page when the prop is absent. */
  private handleReload = () => {
    if (this.props.onReload) {
      this.props.onReload();
      return;
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="mt-20 flex flex-col items-center justify-center space-y-4">
        <h2 className="text-2xl font-bold text-center text-red-600 dark:text-red-400">
          Something went wrong
        </h2>
        <Button onClick={this.handleReload} variant={"destructive"}>
          Reload lesson
        </Button>
      </div>
    );
  }
}
