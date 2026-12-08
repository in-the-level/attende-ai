const mockCall = jest.fn()
jest.mock("lib/attende/serverApi", () => ({
  callAttende: (...a: unknown[]) => mockCall(...a),
  unwrapData: (b: { data?: unknown }) => b.data,
}))
import { loadPublicPage } from "./loadPublicPage"

const res = (status: number, body: unknown = {}) => ({ status, ok: status < 400, json: async () => body })

describe("loadPublicPage", () => {
  it("returns the page on 200", async () => {
    mockCall.mockResolvedValue(res(200, { data: { page: { title: "T" } } }))
    expect(await loadPublicPage("tok")).toEqual({ kind: "ok", page: { title: "T" } })
  })
  it("404 is not_found", async () => {
    mockCall.mockResolvedValue(res(404))
    expect(await loadPublicPage("tok")).toEqual({ kind: "not_found" })
  })
  it.each([429, 502, 500])("%s is unavailable, not not_found", async (status) => {
    mockCall.mockResolvedValue(res(status))
    expect(await loadPublicPage("tok")).toEqual({ kind: "unavailable" })
  })
  it("a throw is unavailable", async () => {
    mockCall.mockRejectedValue(new Error("boom"))
    expect(await loadPublicPage("tok")).toEqual({ kind: "unavailable" })
  })
})
