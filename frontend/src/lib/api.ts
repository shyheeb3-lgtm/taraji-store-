// src/lib/api.ts

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

// ==================== Core Request ====================

async function apiRequest<T>(
  endpoint: string,
  method: string = "GET",
  body?: object
): Promise<T> {
  const token = localStorage.getItem("access_token");

  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(error.detail || `HTTP ${res.status}`);
  }

  return res.json();
}

// ==================== Auth ====================

export async function login(username: string, password: string) {
  const data = await apiRequest<{ access_token: string; token_type: string; role: string; username: string }>(
    "/auth/login",
    "POST",
    { username, password }
  );
  localStorage.setItem("access_token", data.access_token);
  return data;
}

export function logout() {
  localStorage.removeItem("access_token");
}

export function isAuthenticated() {
  return !!localStorage.getItem("access_token");
}

export function getMe() {
  return apiRequest<{ username: string; role: string }>("/auth/me");
}

// ==================== Comments ====================

export function getComments(params?: {
  page?: number;
  page_size?: number;
  status?: string;
  source?: string;
}) {
  const query = new URLSearchParams(params as Record<string, string>).toString();
  return apiRequest<{
    comments: Comment[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  }>(`/comments?${query}`);
}

export function getComment(id: string) {
  return apiRequest<Comment>(`/comments/${id}`);
}

export function updateComment(id: string, data: Partial<Comment>) {
  return apiRequest(`/comments/${id}`, "PUT", data);
}

export function deleteComment(id: string) {
  return apiRequest(`/comments/${id}`, "DELETE");
}

// ==================== Analysis ====================

export function getAnalysisStats() {
  return apiRequest<{
    overview: {
      total_comments: number;
      analyzed: number;
      pending: number;
      reviewed: number;
      flagged: number;
      spam: number;
      analysis_rate: string;
    };
    sentiment: {
      positive: number;
      negative: number;
      neutral: number;
      positive_percent: string;
      negative_percent: string;
    };
    classification: {
      complaint: number;
      encouragement: number;
      question: number;
      other: number;
    };
  }>("/analysis/stats");
}

export function analyzeBulk(groq_api_key: string, limit = 20, source?: string) {
  return apiRequest("/analysis/bulk", "POST", { groq_api_key, limit, source });
}

export function analyzeOne(comment_id: string, groq_api_key: string) {
  return apiRequest(`/analysis/comment/${comment_id}`, "POST", {
    comment_id,
    groq_api_key,
  });
}

export function getSuggestedReplies(limit = 10, sentiment?: string) {
  const query = new URLSearchParams({
    limit: String(limit),
    ...(sentiment && { sentiment }),
  }).toString();
  return apiRequest(`/analysis/replies?${query}`);
}

export function retryFailed() {
  return apiRequest("/analysis/retry-failed", "POST");
}

// ==================== Scraping ====================

export function scrapeFacebook(data: {
  apify_token: string;
  page_url: string;
  max_posts?: number;
  max_comments?: number;
  save_to_db?: boolean;
}) {
  return apiRequest("/scrape/facebook/auto", "POST", data);
}

export function scrapeInstagram(data: {
  apify_token: string;
  page_url: string;
  max_posts?: number;
  max_comments?: number;
  save_to_db?: boolean;
}) {
  return apiRequest("/scrape/instagram/auto", "POST", data);
}

export function scrapeTikTok(data: {
  apify_token: string;
  page_url: string;
  max_videos?: number;
  max_comments?: number;
  save_to_db?: boolean;
}) {
  return apiRequest("/scrape/tiktok/auto", "POST", data);
}

export function getScrapeStatus() {
  return apiRequest("/scrape/status");
}

export function testApify(apify_token: string) {
  return apiRequest("/scrape/test", "POST", { apify_token });
}

// ==================== Products ====================

export interface SizeStock {
  size: string;
  quantity: number;
}

export interface ColorVariant {
  color: string;
  hex?: string;
  images: string[];
  sizes: SizeStock[];
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  category: "jersey" | "training" | "accessories" | "footwear" | "lifestyle";
  price: number;
  brand?: string;
  season?: string;
  is_active: boolean;
  tags: string[];
  product_url?: string;
  variants: ColorVariant[];
  total_stock?: number;
  created_at: string;
  updated_at: string;
}

export function getPosts(params?: {
  source?: string;
  has_product?: boolean;
  skip?: number;
  limit?: number;
}) {
  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])
    )
  ).toString();
  return apiRequest<{ total: number; posts: Post[] }>(`/posts?${query}`);
}

export function getPost(id: string) {
  return apiRequest<Post & { linked_product?: Product; scraped_comments_count?: number }>(`/posts/${id}`);
}

export function getPostComments(id: string, skip = 0, limit = 50) {
  return apiRequest<{ post_id: string; post_url: string; total: number; comments: Comment[] }>(
    `/posts/${id}/comments?skip=${skip}&limit=${limit}`
  );
}

export interface Post {
  id: string;
  source: "facebook" | "instagram" | "tiktok";
  post_url?: string;
  product_url?: string;
  text?: string;
  author?: string;
  author_id?: string;
  likes_count?: number;
  comments_count?: number;
  shares_count?: number;
  published_at?: string;
  imported_by?: string;
  imported_at?: string;
  has_product: boolean;
}

export function getProductByUrl(url: string) {
  return apiRequest<Product>(`/products/by-url?url=${encodeURIComponent(url)}`);
}

export function getProducts(params?: {
  category?: string;
  in_stock?: boolean;
  search?: string;
  skip?: number;
  limit?: number;
}) {
  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])
    )
  ).toString();
  return apiRequest<{ total: number; products: Product[] }>(`/products?${query}`);
}

export function getProduct(id: string) {
  return apiRequest<Product>(`/products/${id}`);
}

export function getProductStock(id: string) {
  return apiRequest<{
    product_id: string;
    total_stock: number;
    breakdown: { color: string; size: string; quantity: number }[];
  }>(`/products/${id}/stock`);
}

export function createProduct(data: Omit<Product, "id" | "created_at" | "updated_at" | "total_stock">) {
  return apiRequest<Product>("/products", "POST", data);
}

export function updateProduct(id: string, data: Partial<Product>) {
  return apiRequest<Product>(`/products/${id}`, "PUT", data);
}

export function updateProductStock(id: string, color: string, size: string, quantity: number) {
  const query = new URLSearchParams({ color, size, quantity: String(quantity) }).toString();
  return apiRequest(`/products/${id}/stock?${query}`, "PATCH");
}

export function deleteProduct(id: string) {
  return apiRequest(`/products/${id}`, "DELETE");
}

export interface Comment {
  id: string;
  text: string;
  author: string;
  source: "facebook" | "instagram" | "tiktok";
  source_url?: string;
  language?: string;
  status: "pending" | "analyzed" | "reviewed" | "flagged" | "spam";
  sentiment?: "positive" | "negative" | "neutral";
  sentiment_score?: number;
  classification?: "complaint" | "encouragement" | "question" | "other";
  confidence?: number;
  suggested_reply?: string;
  is_analyzed: boolean;
  created_at: string;
  analyzed_at?: string;
}



