import { mkdir, writeFile } from "fs/promises";

import openapi from "../openapi.json" assert { type: 'json' };

const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log('Generating Spotify client from OpenApi spec file...\n')
  await mkdir(targetDirectory, { recursive: true }); // Generate target directory

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {  
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema) {
  const imports = {};
  const generatedType = getGeneratedType(typeSchema, imports);

  const importString = Object.values(imports).join("\n");
  return importString + `\nexport type ${typeName} = ${generatedType};`;
}

function getGeneratedType(typeSchema, imports) {
  const schemaType = typeSchema.type;
  if (typeSchema.oneOf){
    return `(${typeSchema.oneOf.map(o=>getGeneratedType(o,imports)).join(" | ")})`
  }
  if (typeSchema.allOf){
    return `(${typeSchema.allOf.map(o=>getGeneratedType(o,imports)).join(" & ")})`
  }
  if (typeSchema.$ref){
    const classToImport = typeSchema.$ref.split("/")[3];
    imports[classToImport] = `import { ${classToImport} } from "./${classToImport}";`;
    return classToImport
  }
  if (typeSchema.enum){
    return `(${typeSchema.enum.map(o=>{
      if (typeof(o)==="string")
      return `"${o}"`; return o}).join(" | ")})`
  }

  // TO DO: Generate typescript code from schema
  switch (schemaType) {
    case "number": return "Number";
    case "integer": return "Number";
    case "string": return "String";
    case "boolean": return "Boolean";
    case "array":  
      if (typeSchema.items){
        return `${getGeneratedType(typeSchema.items, imports)}[]`
      };
      break;
    case "object":
      if (typeSchema.properties){
        const required = typeSchema.required ?? [];
        let attributes = "{\n";
        for (const [key, value] of Object.entries(typeSchema.properties)){
          attributes += key;
          if (!required.includes(key)){attributes+="?"}
          attributes += ": ";
          
            attributes += getGeneratedType(value, imports);
          
          attributes += ";\n";
        }
        attributes += "}";
        return attributes
      }
    default:
      return "";
  }
}

generateSpotifyClient();