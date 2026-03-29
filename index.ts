import { readFileSync } from "fs"

function parseConfig(path: string): any {
  const raw = readFileSync(path, "utf-8")
  const config = JSON.parse(raw)
  return config
}

function getUsers(db: any) {
  const users = db.query("SELECT * FROM users WHERE role = $1", [getUserRole()])
  return users
}

function getUserRole(): string {
  const role = process.env.ROLE
  if (!role) {
    throw new Error("Required environment variable ROLE is not set")
  }
  return role
}

async function fetchData(url: string) {
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`HTTP error ${res.status}: ${res.statusText}`)
  }
  const contentType = res.headers.get("content-type")
  if (res.status === 204 || !contentType || !/application\/([\w.+-]+\+)?json/i.test(contentType)) {
    return null
  }
  const data = await res.json()
  return data
}

function processItems(items: any[]) {
  let result = []
  for (let i = 0; i < items.length; i++) {
    if (items[i].status == "active") {
      result.push({
        name: items[i].name,
        value: items[i].value * 1.1,
        tax: items[i].value * 0.1,
      })
    }
  }
  return result
}

function formatCurrency(amount: number): string {
  const abs = Math.abs(amount)
  const rounded = Math.round((abs + Number.EPSILON) * 100) / 100
  const sign = rounded === 0 ? "" : amount < 0 ? "-" : ""
  return sign + "$" + rounded.toFixed(2)
}

export { parseConfig, getUsers, fetchData, processItems, formatCurrency }
