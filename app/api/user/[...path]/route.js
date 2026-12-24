import { proxyBackendRequest } from "@/services/serverProxy";

async function proxyUserRequest(request, { params }) {
  const resolvedParams = await params;
  const pathParts = resolvedParams.path || [];
  const path = pathParts.join("/");
  const url = new URL(request.url);

  return proxyBackendRequest(request, {
    targetPaths: [
      `/api/user/${path}${url.search}`,
      `/api/v1/user/${path}${url.search}`,
    ],
    isAdminScope: false,
    authMode: "none",
  });
}

export const GET = proxyUserRequest;
export const POST = proxyUserRequest;
export const PUT = proxyUserRequest;
export const PATCH = proxyUserRequest;
export const DELETE = proxyUserRequest;
export const OPTIONS = proxyUserRequest;
