var builder = DistributedApplication.CreateBuilder(args);

var server = builder.AddProject<Projects.AspireApp1_Server>("server")
    .WithHttpHealthCheck("/health")
    .WithExternalHttpEndpoints();

var webfrontend = builder.AddViteApp("webfrontend", "../frontend")
    .WithReference(server)
    .WithEndpoint("http", endpoint => endpoint.Port = 5173)
    .WaitFor(server);

server.PublishWithContainerFiles(webfrontend, "wwwroot");

builder.Build().Run();
