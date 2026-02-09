const express = require("express")
const app = express();
const PUERTO = process.env.PUERTO || 3000;

const fs = require("fs").promises;
const path = require("path");
const pathArchivo = path.join(__dirname, "tareas.json")

const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const pathUsuarios = path.join(__dirname, "usuarios.json"); 
const SECRET_KEY = "ES_SECRETA"


app.use(express.json())

const leerDatos = async (archivo) => {
    const data = await fs.readFile(archivo, "utf-8");
    return JSON.parse(data)
}

const guardarDatos = async (archivo, datos) =>{
    await fs.writeFile(archivo, JSON.stringify(datos, null, 2))
}

const autenticarToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(401).send('Acceso denegado');

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (err) return res.status(403).send('Token inválido');
        req.user = user;
        next();
    });
};


app.get("/tareas", autenticarToken, async (req, res, next) => {
    try {
        const tareas = await leerDatos(pathArchivo);
        res.status(200).json(tareas);
    } catch (error) { next(error); }
});

app.post("/tareas", autenticarToken, async (req, res, next) => {
    try {
        const { titulo, descripcion } = req.body;
        if (!titulo || !descripcion) {
            const err = new Error("Titulo y descripcion son requeridos");
            err.statusCode = 400;
            throw err;
        }
        const tareas = await leerDatos(pathArchivo);
        const nuevaTarea = { id: Date.now().toString(), titulo, descripcion, completada: false };
        tareas.push(nuevaTarea);
        await guardarDatos(pathArchivo, tareas);
        res.status(201).json(nuevaTarea);
    } catch (error) { next(error); }
});

app.put("/tareas/:id", autenticarToken, async (req, res, next) => {
    try {
        const { id } = req.params;
        const { titulo, descripcion, completada } = req.body;
        let tareas = await leerDatos(pathArchivo);
        const index = tareas.findIndex(t => t.id === id);
        if (index === -1) {
            const err = new Error("Tarea no encontrada");
            err.statusCode = 404;
            throw err;
        }
        tareas[index] = { ...tareas[index], titulo, descripcion, completada };
        await guardarDatos(pathArchivo, tareas);
        res.status(200).json(tareas[index]);
    } catch (error) { next(error); }
});

app.delete("/tareas/:id", autenticarToken, async (req, res, next) => {
    try {
        const { id } = req.params;
        let tareas = await leerDatos(pathArchivo);
        const nuevaTareas = tareas.filter(t => t.id !== id);
        if (tareas.length === nuevaTareas.length) {
            const err = new Error("La tarea no se encontro");
            err.statusCode = 404;
            throw err;
        }
        await guardarDatos(pathArchivo, nuevaTareas);
        res.status(200).json({ mensaje: "La tarea se elimino con exito" });
    } catch (error) { next(error); }
});


app.post("/register", async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const usuarios = await leerDatos(pathUsuarios);
        const passwordHash = await bcrypt.hash(password, 10);
        usuarios.push({ id: Date.now(), email, password: passwordHash });
        await guardarDatos(pathUsuarios, usuarios);
        res.status(201).send("Usuario registrado");
    } catch (error) { next(error); }
});

app.post("/login", async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const usuarios = await leerDatos(pathUsuarios);
        const usuario = usuarios.find(u => u.email === email);
        if (usuario && await bcrypt.compare(password, usuario.password)) {
            const token = jwt.sign({ email: usuario.email }, SECRET_KEY);
            res.json({ token });
        } else {
            res.status(401).send("Credenciales incorrectas");
        }
    } catch (error) { next(error); }
});

app.use((err, req, res, next) => {
    console.error(`[Error Log]: ${err.stack}`); 
    
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        error: true,
        status: statusCode,
        message: err.message || "Error interno del servidor"
    });
});

app.listen(PUERTO, () => {
    console.log(`Servidor http://localhost:${PUERTO}`);
});

app.use((err, req, res, next) => {
    console.error("[ERROR LOG]: ${err.stack}");
    const statusCode = err.statusCode || 500;
    res.status(500).json({ 
        error: true,
        status: statusCode,
        message: err.message || "Error interno en el servidor es nuestra culpa (U-U)"});
});

