/**
 * Property 1: Auth store consistency
 *
 * For any sequence of setTokens / clearAuth calls,
 * isAuthenticated === (accessToken !== null) must always hold.
 *
 * Validates: Requirements 1.7, 1.8, 2.5
 */
import { describe, it, expect, beforeEach } from "vitest"
import fc from "fast-check"
import { useAuthStore } from "@/store/auth.store"

// Reset store state before each test
beforeEach(() => {
  useAuthStore.getState().clearAuth()
})

// Arbitrary for a valid token payload
const tokenArb = fc.record({
  accessToken: fc.string({ minLength: 1 }),
  refreshToken: fc.string({ minLength: 1 }),
  userId: fc.string({ minLength: 1 }),
})

// A command is either "setTokens" (with a payload) or "clearAuth"
type Command =
  | { type: "setTokens"; payload: { accessToken: string; refreshToken: string; userId: string } }
  | { type: "clearAuth" }

const commandArb: fc.Arbitrary<Command> = fc.oneof(
  tokenArb.map((payload) => ({ type: "setTokens" as const, payload })),
  fc.constant({ type: "clearAuth" as const })
)

describe("Auth store — Property 1: consistency invariant", () => {
  it("isAuthenticated always equals (accessToken !== null) after any sequence of operations", () => {
    fc.assert(
      fc.property(fc.array(commandArb, { minLength: 1, maxLength: 20 }), (commands) => {
        // Reset to a clean state for each run
        useAuthStore.getState().clearAuth()

        for (const cmd of commands) {
          if (cmd.type === "setTokens") {
            useAuthStore.getState().setTokens(cmd.payload)
          } else {
            useAuthStore.getState().clearAuth()
          }

          const { accessToken, isAuthenticated } = useAuthStore.getState()

          // INVARIANT: isAuthenticated === (accessToken !== null)
          expect(isAuthenticated).toBe(accessToken !== null)
        }
      })
    )
  })

  it("setTokens sets isAuthenticated to true", () => {
    fc.assert(
      fc.property(tokenArb, (tokens) => {
        useAuthStore.getState().clearAuth()
        useAuthStore.getState().setTokens(tokens)
        const state = useAuthStore.getState()
        expect(state.isAuthenticated).toBe(true)
        expect(state.accessToken).toBe(tokens.accessToken)
        expect(state.refreshToken).toBe(tokens.refreshToken)
        expect(state.userId).toBe(tokens.userId)
      })
    )
  })

  it("clearAuth sets isAuthenticated to false and all tokens to null", () => {
    fc.assert(
      fc.property(tokenArb, (tokens) => {
        useAuthStore.getState().setTokens(tokens)
        useAuthStore.getState().clearAuth()
        const state = useAuthStore.getState()
        expect(state.isAuthenticated).toBe(false)
        expect(state.accessToken).toBeNull()
        expect(state.refreshToken).toBeNull()
        expect(state.userId).toBeNull()
      })
    )
  })
})
