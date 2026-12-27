import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string; testReset?: string }> }) {
  const { reset, testReset } = await searchParams;
  return <LoginForm resetDone={reset === "1"} testReset={testReset === "1"} />;
}
