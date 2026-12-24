terraform {
  required_version = ">= 1.11.0"

  required_providers {
    edge = {
      source  = "registry.opentofu.org/takos-inc/edge"
      version = "~> 2.0"
    }
  }
}

locals {
  assets_artifact = {
    url    = var.assets_manifest_url
    sha256 = var.assets_manifest_sha256
  }
}

resource "edge_worker" "app" {
  name = var.project_name

  spec = {
    compatibility_date = "2026-04-01"

    assets = {
      manifest           = local.assets_artifact
      html_handling      = "auto-trailing-slash"
      not_found_handling = "single-page-application"
    }
  }
}
