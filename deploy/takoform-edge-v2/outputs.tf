output "launch_url" {
  description = "Canonical HTTPS address assigned by the Edge Worker."
  value       = edge_worker.app.url
}

output "app_url" {
  description = "Canonical application origin without trailing slash."
  value       = trimsuffix(edge_worker.app.url, "/")
}

output "worker_name" {
  description = "Portable Edge Worker name."
  value       = edge_worker.app.name
}

output "edge_resource_ids" {
  description = "Host-assigned Edge 2.0.0 Resource UIDs created for this installation."
  value = {
    worker = edge_worker.app.id
  }
}
