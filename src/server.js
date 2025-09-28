import "dotenv/config";
import connectDB from "./db/db-connect.js";
import app from "./app.js";



connectDB()
.then(()=>{
  app.listen(process.env.PORT, () => {
    console.log(`Server is running on port ${process.env.PORT}`);
    console.log(`server url: http://localhost:${process.env.PORT}`);
  });
})
.catch((error) => {
  console.log("Error connecting to MongoDB:", error);
})

