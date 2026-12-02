package model

// RouteKey identifies an API route by its method and its registered path.
func RouteKey(method, path string) string {
	return method + " " + path
}

// IsProtectedRoute reports whether the route is served to an authenticated
// caller only.
func IsProtectedRoute(method, path string) bool {
	_, ok := RoutePermissions[RouteKey(method, path)]
	return ok
}
