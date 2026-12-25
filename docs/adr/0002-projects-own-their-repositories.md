# Projects live in their own repositories

Each project has its own repository beside the factory, so it can have its own access, history and deployment, and client work can be handed over without exposing anything else. Templates are copied once and then belong to the project. CI is called by version tag, so a fix reaches every project without copying. The cost is that improvements to a template don't reach existing projects automatically.
