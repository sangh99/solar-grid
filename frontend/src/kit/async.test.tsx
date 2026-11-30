import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AsyncView, useAsync } from "./async";
import { ApiError } from "../api/client";

function Probe({ fail }: { fail: boolean }) {
  const state = useAsync(() => (fail ? Promise.reject(new ApiError(500, "RULE_ENGINE", "The rule engine could not complete.")) : Promise.resolve({ value: 42 })), [fail]);
  return (
    <AsyncView state={state}>
      {(data) => <p>value {data.value}</p>}
    </AsyncView>
  );
}

describe("AsyncView", () => {
  it("renders data once the loader resolves", async () => {
    render(<Probe fail={false} />);
    expect(await screen.findByText("value 42")).toBeInTheDocument();
  });

  it("renders an error state with a retry affordance", async () => {
    render(<Probe fail />);
    expect(await screen.findByText(/could not complete/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try loading again/i })).toBeInTheDocument();
  });
});
