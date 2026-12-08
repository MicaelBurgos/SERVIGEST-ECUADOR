import express from "express";
import cors from "cors";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { config } from "./config/config.js";
import { especificacion } from "./docs/openapi.js";
import routes_auth from "./routes/routes_auth.js";
import routes_usuarios from "./routes/routes_usuarios.js";
import routes_clientes from "./routes/routes_clientes.js";
import routes_tecnicos from "./routes/routes_tecnicos.js";
import routes_catalogos from "./routes/routes_catalogos.js";
import routes_solicitudes from "./routes/routes_solicitudes.js";
import routes_adjuntos from "./routes/routes_adjuntos.js";
import routes_dashboard from "./routes/routes_dashboard.js";
import routes_notificaciones from "./routes/routes_notificaciones.js";
import { rutaNoEncontrada, manejadorErrores } from "./middlewares/manejador_errores.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use("/api/docs.json", (req, res) => res.json(especificacion));
app.use(
    "/api/docs",
    helmet({ contentSecurityPolicy: false }),
    swaggerUi.serve,
    swaggerUi.setup(especificacion, { customSiteTitle: "ServiGest API" })
);
app.use(helmet());
app.use(cors({ origin: config.corsOrigen, exposedHeaders: ["Location", "Content-Disposition"] }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/salud", (req, res) => res.json({ estado: "ok" }));

app.use("/api/auth", routes_auth);
app.use("/api/usuarios", routes_usuarios);
app.use("/api/clientes", routes_clientes);
app.use("/api/tecnicos", routes_tecnicos);
app.use("/api/solicitudes", routes_solicitudes);
app.use("/api/adjuntos", routes_adjuntos);
app.use("/api/notificaciones", routes_notificaciones);
app.use("/api/dashboard", routes_dashboard);
app.use("/api", routes_catalogos);

app.use(rutaNoEncontrada);
app.use(manejadorErrores);

export default app;
