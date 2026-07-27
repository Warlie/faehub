/**
 * @author Stefan Wegerhoff
 * @version 1.0
*/

/**
*	global function for creating a card with a sub card in it.
*	Those cards are Bootstrap elements with the following structure:
*	There is a head with a title and a body with some values in it. Next to the head, you can add buttons.
*	In addition, there is a selection box for selections.
*
*	@param mytitle 			: the text in the head
*	@param listOfValues 	: array of objects with the following attributes
		name : name shown in the label of the input element
		value: value of the input element 
		behavior : function that will executetd after altering the value 
		placeholder : text, shown, when the input field is empty  
		readonly : neither show the input element as a box nor let it be editable
*	@param objectforLink 	: there is no use, yet.
*	@param arrayForButtons	: array of objects with following attributes
		type : for a class, adressing the Bootstrap framework
		name : text in the button
		behavior : the on click event function
*	@return array with the attributes node for inserting and body for editing

for(var child in thisNode.childNodes){ .childNodes[child]
	schemataToJson();
    
	}
*/
var inTest = false;
//if(inTest)

String.prototype.escapeSpecialChars = function() {

    return this.replace(/[\\]/g, '\\\\')
        .replaceAll(/[\/]/g, '\\/')
        .replaceAll(/[\b]/g, '\\b')
        .replaceAll(/[\f]/g, '\\f')
        .replaceAll(/[\n]/g, '\\n')
        .replaceAll(/[\r]/g, '\\r')
        .replaceAll(/[\t]/g, '\\t')
        .replaceAll(/[\"]/g, '\\"')
        .replaceAll(/[']/g, '&apos;');
    //    .replaceAll(/[\']/g, "\\\\'");
};
String.prototype.unescapeSpecialChars = function() {
    return this
        .replaceAll('&apos;', "'")
        .replaceAll('\\"', '"')
        .replaceAll('\\\\', '\\') // Wichtig: erst \\ dann andere!
        .replaceAll('\\/', '/')
        .replaceAll('\\b', '\b')
        .replaceAll('\\f', '\f')
        .replaceAll('\\n', '\n')
        .replaceAll('\\r', '\r')
        .replaceAll('\\t', '\t');
};
String.prototype.decodeHTMLEntities = function() {
    var entities = [
        ['amp', '&'],
        ['apos', '\''],
        ['#x27', '\''],
        ['#x2F', '/'],
        ['#39', '\''],
        ['#47', '/'],
        ['lt', '<'],
        ['gt', '>'],
        ['nbsp', ' '],
        ['quot', '"']
    ];

    let decodedText = this;
    
    for (var i = 0, max = entities.length; i < max; ++i)
        decodedText = decodedText.replace(new RegExp('&' + entities[i][0] + ';', 'g'), entities[i][1]);

    return decodedText;
};

function replacer(key, value) {

	
	if (typeof value === 'string')
    
	return value; // .escapeSpecialChars()

		else
			return value;

}





if(!de)var de = {};
if(!de.faehub)de.faehub = {};
if(!de.faehub.library)de.faehub.library = {
	
	"componentsToOptions" : (components, id) => {
		
			let selection = document.getElementById(id);
		
			while (selection.firstChild)selection.firstChild.remove(); 
			
			components.forEach((element) => {
			let testme = document.createElement("option");
			testme.setAttribute("value", element.name);
			testme.appendChild(document.createTextNode(element.name));
			selection.appendChild(testme);
		
			});

	},
	"componentsToOptions2" : (components, selection) => {



			while (selection.firstChild)selection.firstChild.remove();

			components.forEach((element) => {
			let testme = document.createElement("option");
			testme.setAttribute("value", element.name);
			testme.appendChild(document.createTextNode(element.name));
			selection.appendChild(testme);

			});

	},
	/*
	*	Rewrites one qualified reference string ("schema.name", "schema.name.path...").
	*	Anchored at segment boundaries: matches only if "schema.oldName" is followed by
	*	'.', or end of string — never inside a word and never across '#'
	*	(family semantics are built by the caller enumerating explicit pairs).
	*	Returns the rewritten string, or the original if it does not match.
	*/
	"renameQualified" : (value, schema, oldName, newName) => {

			let prefix = schema + "." + oldName;

			if(typeof value != 'string' || !value.startsWith(prefix))
				return value;

			let boundary = value.charAt(prefix.length);
			if(boundary === '' || boundary === '.')
				return schema + "." + newName + value.substring(prefix.length);

			return value;
	},
	/*
	*	Structure-aware reference rewrite over an element_model object.
	*	Touches ONLY the three reference field types (id, traverse, element) —
	*	prose, asset names and everything else stay untouched.
	*	pairs: [{schema, oldName, newName}, ...]
	*	Returns the number of rewritten fields.
	*/
	"rewriteNameRefs" : function rewriteNameRefs(node, pairs) {

			let count = 0;

			if(Array.isArray(node))
			{
				node.forEach((child) => { count += rewriteNameRefs(child, pairs); });
				return count;
			}

			if(node === null || typeof node != 'object')
				return count;

			for(let key in node)
			{
				if(!node.hasOwnProperty(key)) continue;

				if((key == "id" || key == "traverse" || key == "element") && typeof node[key] == 'string')
				{
					pairs.forEach((pair) => {
						let rewritten = de.faehub.library.renameQualified(node[key], pair.schema, pair.oldName, pair.newName);
						if(rewritten !== node[key])
						{
							node[key] = rewritten;
							count++;
						}
					});
				}
				else
					count += rewriteNameRefs(node[key], pairs);
			}

			return count;
	},
	"findObject" : function(obj){
		const keys = Object.keys(this);
		let res = true;
		//.hasOwnProperty
		keys.forEach((key) => {
			//	console.debug(obj[key], this[key], key);
			if(key in obj)
				{
					//console.debug(typeof obj[key]);
					// '#'-suffix = family/namespace filter: {name:"bip#"} matches
					// the stem "bip" and every "bip#..." descendant
					if(typeof this[key] == 'string' && this[key].endsWith('#') && typeof obj[key] == 'string')
						res = (obj[key] == this[key].slice(0, -1) || obj[key].startsWith(this[key])) && res;
					else
						res = (obj[key] == this[key]) && res;
				}
				else
				{
					res = false;
				}});
			return res;
		
			

	},
	"followPath" : function(path, obj, offset = 0)
	{ 
		let pos = obj;
		let blub;
		let part = "";
		let successfulPath = "";
		let parts = path.split('.').reverse();
		while(parts.length > offset)
		{
			part = parts.pop();
			
			successfulPath += '.' + part;
			pos = pos[part];
			if(pos == undefined){
				console.debug(obj);
				throw new Error("'" + path + "' isn't valid. Successful " + successfulPath);
			}
		}
			
		return pos;
	},
	/*
	*	returns an arry of objects, containing the attibute mentioned in myKey, based on obj. With "withRef" it will return the json object, too.
	*	@param obj: random json object
	*	@param myKey: name of the attribute
	*	@param withRef: ref
	*/
	"extractIds" : function (obj, myKey = "id", withRef = false) {
		var intern = function(obj, idKey, withRef){

  var ids = [];
  // Überprüfen Sie, ob das aktuelle Objekt ein Array ist
  if (Array.isArray(obj)) {
    // Iterieren Sie über jedes Element im Array
    obj.forEach(function (item) {
      // Rekursiv IDs extrahieren und dem Array hinzufügen
      ids = ids.concat(intern(item, idKey, withRef));
    });
  } else if (typeof obj === 'object' && obj !== null) {
    // Überprüfen Sie, ob das aktuelle Objekt eine "id"-Eigenschaft hat
    if (obj.hasOwnProperty(idKey) && obj[idKey] != "") {
      // Fügen Sie die "id" dem Array hinzu
      ids.push((withRef ? {'id':obj[idKey], 'ref': obj} : obj[idKey]));
    }
    // Iterieren Sie über alle Schlüssel im aktuellen Objekt
    Object.keys(obj).forEach(function (key) {
      // Rekursiv IDs extrahieren und dem Array hinzufügen
      ids = ids.concat(intern(obj[key],idKey, withRef));
    });
  }
  return ids;
  		};
  return intern(obj, myKey, withRef);
},
/*
* needs a proper
*/
"createList": function(bunch, statement, document, posInDoc, handle, docElement = false, add = false)
 	{ 
 		let  mybunch = null;
 		
 		if(Array.isArray(statement))
 			{
 			
 				let first = true;
 				statement.forEach((item)=>{ 
 						
 						de.faehub.library.createList(bunch, item, document, posInDoc, handle, docElement ,  !first);
 						first = false;
 				});
 				return ;
 			}
 			
 		
 		
 		if(clazz = de.faehub.library.getClassByName(bunch))
 		{
 			let element_list = handle.givesComponents( clazz, statement );
 			let res = [];

 			if(element_list.length > 0)
 			{
 				
 				
 				element_list.forEach((item)=>{ 
 						let id = item.name;
 						if("used_schema" in  item)id = item.used_schema + "." + id;
 						res.push(id); 
 				});

 				try{
 				let enums = de.faehub.library.followPath(posInDoc, document);
 				
 				if(enums  !== undefined)
 				{
 					if(!add)enums.length = 0;
 					enums.push(...res);
 				}
 				
 				}
 				catch(error)
 				{
 					console.debug(statement);
 					console.error(error);
 					console.debug("boob");
 				}


 			}
 			else
 				console.error(statement);
 		}
 		else
 			console.error("there is no class:" + bunch);
 		/*
 		let schema_element = this.handle.givesComponents( Schema, {'name':element.schema}).pop();
 		let res = [];
 		
 		if(schema_element !== undefined)
 		{
 			schema_element.hasStoryElements.forEach((item)=>{ res.push(item.name); });

 			let enums = de.faehub.library.followPath(element.posInSchema, this._schema);
 			if(enums  !== undefined)
 			{
 				enums.length = 0;
 				enums.concat(res);
 			}
 			
 		}
 		*/
 	},
 	"setValueInDoc" : function(document, posInDoc, value){
 	 	    //"posInDoc":"schemaName",
    //"source" : "used_schema" document, posInDoc, value

    		let last = posInDoc.split('.').pop();
    		let attrib = de.faehub.library.followPath(posInDoc, document, 1);
    		attrib[last] = value;
    		
    		//console.debug(document);
    		
    
 	}
 	
 	,
 	"getClassByName" : function(name){return  de.faehub.handle.STRUCTUR.filter(function(element){console.debug(element); return  element.name ==  name;}).pop();}
 	,
 	"comparePaths" : function(path1, path2, length)
 	{ 
 		console.debug(path1, path2, length);
 		let pathArray1 = path1.split('.').reverse();
 		let pathArray2 = path2.split('.').reverse();
 		for (let i = 0; i < Math.min(pathArray1.length, pathArray2.length, length); i++)
 			if(pathArray1[i] != pathArray2[i])
 			{
 				console.debug(pathArray1[i] != pathArray2[i]);
 				return false;
 			}
 			return true;
 	}
 	,
/**
 * Generiert eine Adjazenzmatrix aus einem Array von Tupeln (Kanten).
 *
 * @param {Array<Array<string>>} edges Ein Array von Tupeln, z.B. [['A', 'B'], ['B', 'C']].
 * @param {boolean} isDirected True, wenn die Kanten gerichtet sind (A->B != B->A),
 * False, wenn ungerichtet (A-B == B-A).
 * @returns {Object<string, Object<string, number>>} Die Adjazenzmatrix.
 */
"generateAdjacencyMatrix" : function(edges, isDirected = false) {
    // 1. Alle eindeutigen Knoten (Namen) sammeln
    let nodes = new Set();
    edges.forEach(edge => {
        nodes.add(edge[0]);
        nodes.add(edge[1]);
    });
    // Array der eindeutigen Knoten, sortiert für konsistente Ausgabe
    const uniqueNodes = Array.from(nodes).sort();

    // 2. Matrix initialisieren (mit Nullen)
    const adjacencyMatrix = {};
    uniqueNodes.forEach(nodeA => {
        adjacencyMatrix[nodeA] = {};
        uniqueNodes.forEach(nodeB => {
            adjacencyMatrix[nodeA][nodeB] = 0;
        });
    });

    // 3. Kanten eintragen (Werte auf 1 setzen)
    edges.forEach(edge => {
        const node1 = edge[0];
        const node2 = edge[1];

        // Für die Kante von node1 zu node2
        adjacencyMatrix[node1][node2] = 1;

        // Wenn der Graph ungerichtet ist, auch die umgekehrte Kante setzen
        if (!isDirected) {
            adjacencyMatrix[node2][node1] = 1;
        }
    });

    return adjacencyMatrix;
},

/**
 * Transformiert eine komplexe Liste von Kantenobjekten in eine einfache Liste von Tupeln
 * (Quellknoten, Zielknoten), geeignet für die Adjazenzmatrix-Generierung.
 *
 * @param {Array<Array<any>>} complexEdgeList Die Eingabeliste im gegebenen Format.
 * @returns {Array<Array<string>>} Eine Liste von Kanten-Tupeln, z.B. [['nodeA', 'nodeB']].
 */
 "transformToAdjacencyEdges" : function(complexEdgeList) {
    const simpleEdges = [];
console.debug(complexEdgeList);
    complexEdgeList.forEach(item => {
        const sourceNode = item[0];
        const targetObject = item[1]; // Das ist das Objekt {id: "...", ref: {...}}

        // Überprüfen, ob targetObject gültig ist und die erwartete Struktur hat
        if (targetObject && typeof targetObject.id === 'string' && targetObject.ref && typeof targetObject.ref.direction === 'string') {
            let targetNode = targetObject.id;
            const direction = targetObject.ref.direction;
            console.debug(targetObject.ref);

            switch (direction) {
            	case "edge-bidirectional":
            		targetNode = targetObject.ref.traverse;
                case "node":

                    // Für ungerichtete oder bidirektionale Kanten zwei Einträge hinzufügen
                    simpleEdges.push([sourceNode, targetNode]);
                    simpleEdges.push([targetNode, sourceNode]);
                    break;
                case "edge-forwards":
                	targetNode = targetObject.ref.traverse;
                    // Gerichtete Kante von Quelle zu Ziel
                    simpleEdges.push([sourceNode, targetNode]);
                    break;
                case "edge-backwards":
                	targetNode = targetObject.ref.traverse;
                    // Gerichtete Kante von Ziel zu Quelle (aus Sicht des sourceNode)
                    simpleEdges.push([targetNode, sourceNode]);
                    break;
                case "none":
                    // Keine Kante hinzufügen, einfach überspringen
                    break;
                default:
                    console.warn(`Unbekannte 'direction' gefunden: ${direction} für Kante von ${sourceNode} zu ${targetNode}`);
            }
        } else {
            console.warn("Ungültiges Kantenobjekt gefunden, übersprungen:", item);
        }
    });

    return simpleEdges;
},
/**
 * Entfernt doppelte Kanten aus einer Liste von Kanten-Tupeln.
 * Berücksichtigt, ob der Graph gerichtet oder ungerichtet ist,
 * um Kanten wie ['A','B'] und ['B','A'] zu behandeln.
 *
 * @param {Array<Array<string>>} edges Die Liste der Kanten-Tupeln.
 * @param {boolean} isDirected True, wenn der Graph gerichtet ist.
 * @returns {Array<Array<string>>} Die Liste der eindeutigen Kanten-Tupeln.
 */
"uniqueEdges" : function(edges, isDirected = true) {
    const uniqueSet = new Set();
    const resultEdges = [];

    edges.forEach(edge => {
        let node1 = edge[0];
        let node2 = edge[1];

        let canonicalEdgeString;

        if (isDirected) {
            // Für gerichtete Kanten: Der String ist einfach 'A->B'
            canonicalEdgeString = `${node1}->${node2}`;
        } else {
            // Für ungerichtete Kanten: 'A-B' ist dasselbe wie 'B-A'.
            // Wir sortieren die Knoten alphabetisch, um eine kanonische Form zu erhalten.
            if (node1 > node2) { // Tausche, damit der kleinere Knoten zuerst steht
                [node1, node2] = [node2, node1];
            }
            canonicalEdgeString = `${node1}-${node2}`;
        }

        if (!uniqueSet.has(canonicalEdgeString)) {
            uniqueSet.add(canonicalEdgeString);
            resultEdges.push(edge); // Füge die Originalkante hinzu
        }
    });

    return resultEdges;
},
/**
 * Gibt eine Adjazenzmatrix formatiert auf der Konsole aus.
 * Nutzt console.table() für bessere Lesbarkeit.
 *
 * @param {Object<string, Object<string, number>>} matrix Die Adjazenzmatrix.
 * @param {string} title Optionaler Titel für die Ausgabe.
 */
"printAdjacencyMatrixTable" : function(matrix, title = "") {
    if (title) {
        console.log(`--- ${title} ---`);
    }

    if (Object.keys(matrix).length === 0) {
        console.log("Matrix ist leer.");
        return;
    }

    // console.table benötigt ein Array von Objekten,
    // wobei die Keys der Objekte die Spaltenüberschriften bilden.
    // Wir müssen unsere Adjazenzmatrix in dieses Format umwandeln.
    const tableData = [];
    const nodes = Object.keys(matrix).sort(); // Sortiert für konsistente Spaltenreihenfolge

    nodes.forEach(rowNode => {
        const row = { 'Knoten': rowNode }; // Erste Spalte ist der Knotenname
        nodes.forEach(colNode => {
            row[colNode] = matrix[rowNode][colNode];
        });
        tableData.push(row);
    });

    console.table(tableData);
},
 	
 	
 	// Im bestehenden Namespace de.faehub.library ergänzen:
 	"apiRequest" : function(options) {
    /*
      options = {
        method: 'GET' | 'POST' | 'PATCH',
        url: 'index.php/?i=...',
        data: {}, // optional, nur für POST/PATCH
        dataType: 'xml' | 'json', // default: 'xml'
        context: this, // optional, Kontext für Callback
        success: function(response) {}, // Callback bei Erfolg
        error: function(request, error) {}, // Callback bei Fehler
      }
    */
    
    var settings = {
        type: options.method || "GET",
        url: options.url,
        cache: false,
        dataType: options.dataType || "xml",
        success: function(response) {
            if (typeof options.success === "function") {
                if (options.context) {
                	var url = options.url;
                	console.error(options.context, url, response);
                    options.success.call(options.context, response);
                } else {
                    options.success(response);
                }
            }
        },
        error: function(request, error) {
            if (typeof options.error === "function") {
                if (options.context) {
                	var url = options.url;
                    options.error.call(options.context, url, options.data, request, error);
                } else {
                    options.error(request, error);
                }
            } else {
                console.error("AJAX Error(" + options.url + "):", error, request);
            }
        }
    };
    // Falls Daten vorhanden und keine GET-Request:
    if (options.data && settings.type !== "GET") {
        settings.data = options.data;
        // Sende als FormData oder als JSON?
        if (options.dataType === "json" || options.contentType === "application/json" || typeof options.data === "string") {
            settings.contentType = "application/json; charset=utf-8";
            settings.data = (typeof options.data === "string") ? options.data : JSON.stringify(options.data);
        }
        
        // Optional: Sonst als form-data, jQuery regelt das dann
    }
    // Aufruf
    console.error(settings);
    return $.ajax(settings);
},
	"stdPostSettings": {
    method: "POST",
    url: "index.php/",
    data: {}, // als form-data
    dataType: "xml",
    context: {'orga' : null, 'fieldsReady' : null, 'field' : '', 'pass' : '', 'event': '' },
    success: function(xml) {
        this.orga.xml = xml;

        this.fieldsReady[this.field] = true;
            							
        if(this.fieldsReady.allTrueOf(this.pass))
        {
        	//console.info(this.event + " got fired by field" + this.field);
           this.orga._fireEvent(this.event,[this.orga]);
        }
    }
},

/**
 * Dijkstra shortest path on a node-weighted graph.
 *
 * @param {Array}   trees       All Story_path instances:
 *                              handle.givesComponents(Story_path)
 * @param {string}  fromId      Start node ID
 * @param {string}  toId        Destination node ID
 * @param {Function} [treeFilter]  Optional predicate to select which trees contribute edges.
 *                              Default: only Buildings_places (tree.savePath === true).
 *                              Pass () => true to include all trees.
 * @returns {{ path: string[], cost: number }|null}
 *          Ordered list of node IDs from start to destination, and total cost.
 *          null if no path exists.
 *
 * Node weight is read from third-element-node.weight (defaults to 1).
 * Cost model: dist[B] = dist[A] + weight[B]  (time spent in destination node).
 */
"shortestPath": function(trees, fromId, toId, treeFilter = tree => tree.savePath) {
    const allTriplets = trees.filter(treeFilter).flatMap(t => t.triplets);

    // build adjacency list
    const adj = new Map();
    allTriplets.forEach(t => {
        const src = t["first-element-id"];
        const dst = t["third-element-id"];
        const w   = t["third-element-node"]?.weight ?? 1;
        if (!adj.has(src)) adj.set(src, []);
        adj.get(src).push({ to: dst, weight: w });
    });

    const dist    = new Map([[fromId, 0]]);
    const prev    = new Map();
    const visited = new Set();
    // simple priority queue — sufficient for game-world graph sizes
    const queue   = [{ id: fromId, dist: 0 }];

    while (queue.length > 0) {
        queue.sort((a, b) => a.dist - b.dist);
        const { id: u, dist: du } = queue.shift();

        if (visited.has(u)) continue;
        visited.add(u);
        if (u === toId) break;

        for (const { to: v, weight: w } of (adj.get(u) ?? [])) {
            if (visited.has(v)) continue;
            const alt = du + w;
            if (alt < (dist.get(v) ?? Infinity)) {
                dist.set(v, alt);
                prev.set(v, u);
                queue.push({ id: v, dist: alt });
            }
        }
    }

    if (!dist.has(toId)) return null;

    const path = [];
    for (let cur = toId; cur !== undefined; cur = prev.get(cur))
        path.unshift(cur);

    return { path, cost: dist.get(toId) };
}


};

if(!de.faehub.engine)
de.faehub.engine = class GameEngine {

	#name;
	#version;
	#description;
	_handle;
	constructor(name, version, description){this.#name = name;this.#version = version;this.#description = description;}
	
	set data_handle(handle){ this._handle = handle;}
	
	get name(){return this.#name;}
	get version(){return this.#version;}
	get description(){return this.#description;}
	get handle(){return this._handle;}
	
};

function schemataToJson(xml, clazz)
{
	
	var conf = ["name"];
	var res = {};

	xml.childNodes.forEach((element) => {
			
		let name = "missing";
			
		if(element.localName == 'name')	name = element.textContent;
			
		if(clazz.STRUCTUR.includes( element.localName ))
		{	
			if(element.textContent)
				res[element.localName] = element.textContent;
			else
			{
				console.error(element.localName + " will be skipted, lines are missing in " + name);
				//console.debug(xml);
				//throw new Error(element.localName + "will be skipted, lines are missing");
			}
		}
		});
	
	//for(var child in thisNode.childNodes){ 
	//.childNodes[child]
    
	//}
	return res;
}

/*
ENUM for data Element Class control
*/
const ELEMENT = {
	NEWDATA : 0,
	FILLEDDATA : 1,
	ALTERED : 2,
	DELETED : 3,
	REFERENCED : 4
}

/*
*	is basic class for the different display elements like human or employee
*	It contains excusivly the ID and the prev attribute.
*/
class Display_Element {
    
	#ID = false; 	// id as a representain in the database
	#name = '';
	#description = '';
	#prev ;			// the object, this object belongs to
	
	#engine_name;
	#engine_version;
	

	
	/* saves the id value */
	#save_json_object = (function (value) {
	//		console.debug("in display Element", value);
			if(value.hasOwnProperty("@attributes"))
			this.#ID = value["@attributes"]["id"];
		
         if(value.hasOwnProperty("name") && typeof value["name"] == 'string')
         	 this.#name = value["name"];

         if(value.hasOwnProperty("description") && typeof value["description"] == 'string')
         	 this.#description = value["description"];
         
         if(value.hasOwnProperty("game_engine") && typeof value["game_engine"] == 'string')
         	 this.#engine_name = value["game_engine"];
		
	});
	
	// state commands beavior of class (refer to the ELEMENT constants
	_element_state = -1;
  	#handle = null; //this is the handle object
	
  	/**
  	* 	@param	json 	:	a json object. The attribute id will be extracted here
  	*	@param 	handle	:	the Employee_Handling object for display and save operations
  	*	@param	state	: 	constant out of the ELEMENT Enums
  	*	@param	prev	:	reference to the object, it belongs to
  	*/
	constructor(json, handle, state = ELEMENT.FILLEDDATA, prev = null)
	{
		//set state for behavior
		this._element_state = state;
		this.#handle = handle;
		this.#prev = prev;
		this.#save_json_object( json );
		//this.json_object = json;
		

	}
	
	//	setter and getter for a new json dataset.
    set json_object(value){this.#save_json_object( value );}
	get json_object(){ return false;} 
	
    // getter for the id. There is no way to alter this value except of the json_object setter
	get ID(){return this.#ID;}
	get name(){return this.#name;}
	get description(){return this.#description;}
	get engine_name(){return this.#engine_name;}
	//get engine_version(){return this.#engine_version;}
	
	// return the element state as an int
	get element_State(){return this._element_state;}
		
	// return  the Employee_Handling object
	get handle(){return this.#handle;}
	
	// return the main object, in case of existing
	get prev(){return this.#prev;}
	
	// clone method for copy and decouple display objects 
	clone(){return null;}
	
	refreshModel(newObject){}
	
	// creates a new object into the db and shows it in the selection display
	create()
	{
		//console.debug(this.json_object);
		
		this.handle.save(this);
	}
	
	/**
	*	saves this object in via a hook in a database
	*	@param avoidEvent : surpresses saving the respond from the server as a new object
	*
	*/
    save(avoidEvent = false){  console.debug("er speichert etwas"); this.handle.save(this,avoidEvent);}
    
    forDelete()
    {
    	this._element_state = ELEMENT.DELETED;
    }
    
    // removes this object
    remove()
    {
    	this.handle.save(this, true, 'DELETE');
    	//console.log("Delete " + this.ID ); 
    }
    
    // alters this object in the way the template contains
    recreate(template){ this.#ID = template.ID; }
    
    //Events
    init(handle){}
    loaded(){}
    ready(handle){}
    beforeChangeEvent(jQueryElement){}  // Event before redraw this element in the overview  (not implemented)
    afterChangeEvent(jQueryElement){}	// Event after redraw this element in the overview (not implemented)
    gotToDoNotification(rows){console.debug("notification", rows);}
    
}



/*
*	This object represents the schema of a game element. 
*/
class Schema extends Display_Element {
  static URI_Call = 'element_schema';
  static CONTAINER = 'schemata';	
  static ELEMENT = 'schema';
  static XPATH = '//schema';
  static STRUCTUR = ["name", "description", "element_schema", "game_engine", "element_config"];
  static AVAILABLESUBCLASSES = [];
  static push(key, value) { Schema.AVAILABLESUBCLASSES[key] = value; }; //
  static GiveClass(key) {
  	if(Schema.AVAILABLESUBCLASSES.hasOwnProperty(key))
  		return  Schema.AVAILABLESUBCLASSES[key];
  	else
  		return Schema}; //
  
  
  /* private */

  #schema;
  #config;
  #isExecutable = false;
  #alter = [];
  #idReplace = [];
  #correspondingStoryElement=[];
  #tempDataset = {};
  
  // existsAs
  #schemaBlockConfig = {};
  
  
  // inserts the forname, surname and gender attribute of the json objeect into the human object
#save_json_object = function(json) {
    // Versucht, element_schema und element_config sicher zu parsen
    try {
        if (json.hasOwnProperty("element_schema") && typeof json["element_schema"] === 'string') {
            try {
                this.#schema = JSON.parse(json["element_schema"]);
            } catch (err) {
                console.error(
                    "[SCHEMA-Parsefehler in " + this.name + "]\n",
                    "Input:", json["element_schema"], "\n",
                    "Fehler:", err.message
                );
            }
        }

        if (json.hasOwnProperty("element_config") && typeof json["element_config"] === 'string') {
            try {
                this.#config = JSON.parse(json["element_config"]);
            } catch (err) {
                console.error(
                    "[CONFIG-Parsefehler " + this.name + "]\n",
                    "Input:", json["element_config"], "\n",
                    "Fehler:", err.message
                );
            }
        }
    } catch (err) {
        // Fängt wirklich alle übrigen Fehler ab
        console.error("[save_json_object] Schwerwiegender Fehler:", err);
    }
};
	

 	
  	#create_ids = function(element)
 	{
 		/*
 		"setID":[
    {"posInDoc":"schemaName", "source":"name"}
    ],
 		*/

console.debug(element);
 			let id = de.faehub.library.followPath(element.posInDoc, this.#schema);
 			console.debug(id);

 	};

  
  /* public */
  
  
  /* same like the display constructor */
	constructor (json, handle, state = ELEMENT.FILLEDDATA, prev){

		
		super(json, handle, state, prev);
		
		this.#save_json_object(json);

		if(this.#config.hasOwnProperty("executable"))this.#isExecutable = this.#config["executable"];
		
		if(this.#config.hasOwnProperty("replaceElements"))this.#alter =  this.#config["replaceElements"];
		
		if(this.#config.hasOwnProperty("set"))this.#idReplace =  this.#config["set"];
		
		if(this.#config.hasOwnProperty("schema"))this.#schemaBlockConfig = this.#config["schema"];
		
		if(this.#schemaBlockConfig.hasOwnProperty("replaceElements"))
			this.#alter = this.#alter.concat( this.#schemaBlockConfig["replaceElements"]);
		
		if(this.#schemaBlockConfig.hasOwnProperty("set"))
			this.#idReplace = this.#idReplace.concat( this.#schemaBlockConfig["set"]);

		
		//console.debug(this.#alter);
		if(this.#alter.length + this.#idReplace.length)
			{
				//console.log(this.name + "is in Eventlistener ready");
				const myschema = this;
				this.handle.addEventListener('ready', (me) =>{ myschema.alterDocument();}, "alterDocument[611]", "calls myschema.alterDocument() for " + this.name) ;
			}
    }
    
    alterDocument()
    {
    	const myhandle = this.handle;
    	const me = this;
    	
    	console.info("loading Enums for Schema:" + this.name);
    	    	console.debug(this.#alter, this.name);
    	this.#alter.forEach(  (item)=>{ de.faehub.library.createList(item.bunch, item.statement, me.schema, item.posInDoc, myhandle);});
    	//console.debug(this.#idReplace);
    	//this.#idReplace.forEach( this.#create_ids.bind(this) );

    }

    /* setters for altering */

    
    /* getters */ 
    get is_executable(){return this.#isExecutable;}
    get schema(){return this.#schema;}
    get schema_editor_structure()
    {
    	
    	let res = JSON.parse(JSON.stringify(this.#schema));
    	
    	/*
    	this.#alter.forEach((item)=>{
    	//list.push(item.name);
    	// goes along a path though a complex object
    	let list = de.faehub.library.followPath(item.posInSchema, res);

    	
    	
    	//collects all storyelements from schema
    	let collection = 
    	this.handle
    	.givesComponents( Schema, {'name':item.schema})[0]
    	.hasStoryElements;
    	
    	//adds all names into the schema's list
    	console.debug(collection);
    	if(list != undefined)
    		collection.forEach((collection_element)=>{list.push(collection_element.name);});
    	console.debug(list);
    	});
    	*/
    	return { schema: res };
    }
    

    
    addStoryElement(element)
    {
    	this.#correspondingStoryElement.push(element);
    	return this;
    }
    
    set tempJsonObject(value){this.#tempDataset = value;}
    
    get hasStoryElements(){
    	return this.#correspondingStoryElement;
    }
    
    createStoryElement(name)
    {

    	let arg = { "name" : name , "description" :this.description ,
    		"game_engine" : this.engine_name,
    		"element_model" : JSON.stringify(this.#tempDataset) ,
    		"used_schema": this.name,
    		"chunk": 'system',
    		"config" : JSON.stringify(this.#config)};
        let ElementClass = StoryElement.GiveClass(this.name);

    	let newElement = new ElementClass(arg, this.handle, ELEMENT.NEWDATA);
    	this.addStoryElement(newElement)
    		.handle
    		.story_element = newElement;
    	return newElement;
    }

    // TODO Function in handle and internal select
    cloneStoryElement(name, original, replaceLinks = false)
    {
    	let model = null;
    	if("element_model" in original)
    		model = JSON.parse(JSON.stringify(original.element_model ));
    	else
    	{
    		console.error(original);
    	}
    	console.debug(model);
    	if(replaceLinks || true)
    	{
    		// structure-aware: only id/traverse/element fields, segment-anchored —
    		// prose and asset names survive the clone
    		de.faehub.library.rewriteNameRefs(model, [{"schema": this.name, "oldName": original.name, "newName": name}]);
    		if("elementName" in model) model.elementName = name;
    		console.debug("clone", original.name, name, model);
    	}
    	model = JSON.stringify(model);

    	let arg = { "name" : name , "description" :original.description ,
    		"game_engine" : original.engine_name,
    		"element_model" : model, // JSON.parse(model),
    		"used_schema": this.name,
    		"chunk": this.chunk,
    		"config" : JSON.stringify(this.#config)};//JSON.parse(JSON.stringify(this.#config))};
        let ElementClass = StoryElement.GiveClass(this.name);
console.debug("clone", "1", arg);
    	let newElement = new ElementClass(arg, this.handle, ELEMENT.NEWDATA);
console.debug("clone", "2", newElement, JSON.stringify(newElement.element_model));    	
    	this.addStoryElement(newElement)
    		.handle
    		.story_element = newElement;
    	return newElement;
    	
    }
    
}
    
/*
const ELEMENT = {
	NEWDATA = 0,
	FILLEDDATA = 1,
	ALTERED = 2,
	DELETED = 3}
	"btn btn-outline-primary"
	"btn btn-outline-secondary"
	"btn btn-outline-danger"
	
*/

class StoryElement extends Display_Element {
	// class constants for moving in json 
  static URI_Call = 'element_model';
  static CONTAINER = 'employees';
  static ELEMENT = 'storyelement'; 
  static XPATH = '//element';
  static STRUCTUR = ["name", "description", "game_engine", "chunk", "element_model", "used_schema", "config"]; //, "used_schema" "element_model"
  static AVAILABLESUBCLASSES = [];
  static push(key, value) { StoryElement.AVAILABLESUBCLASSES[key] = value;};
  static GiveClass(key) {
  	if( StoryElement.AVAILABLESUBCLASSES.hasOwnProperty(key))
  		return   StoryElement.AVAILABLESUBCLASSES[key];
  	else
  		return StoryElement}; //
  
  // data in class
  #personnel_no = '';
  #contract_starts = '';
  #contract_ends = '';
  #human = null;
  #jobs = [];

  #config;
  #schema = '';
  #game;
  #isExecutable = false;
  #alter = [];
  #idReplace = [];
  #orginalBlockConfig = {};
  #correspondingSchema;
  
  /*
  *	extract following data
  *	- element_model as json in #element. corresponding getter is "element_model"
  *	- used_schmea as string in #used_schema. corresponding getter is "used_schema"
      get element_model(){return this.#element ;}
    get used_schema(){return this.#used_schema ;}
    get is_executable(){return this.#isExecutable;}
    get DocumentID(){return this.#used_schema + "." + this.name;}
    get xml(){
  */
  #save_json_object = (function (json) {
	  
  		  if (!json["element_model"])
  		  {
  		  	  console.warn(json["name"] + " is empty");
  		  	  return;
  		  }

  		  if(inTest)console.log(json["name"] + " will be loaded");
         if(json.hasOwnProperty("element_model") && typeof json["element_model"] == 'string')
         {
         	 
         	 
         	 try {
         	 	 this.#element = JSON.parse(json["element_model"].decodeHTMLEntities().trim());
               } catch (err) {
               	   console.error("error in element_model" + this.name);
        	}
         	 console.debug(json["element_model"], json["element_model"].decodeHTMLEntities().trim(), JSON.stringify(this.#element), JSON.parse(json["element_model"].decodeHTMLEntities().trim()));
         }



         
         if(json.hasOwnProperty("used_schema") && typeof json["used_schema"] == 'string')
         {
         	 this.#used_schema = json["used_schema"];
         	 
         	 let schema_element = this.handle.givesComponents( Schema, {'name':this.#used_schema});
         	 
         	 if(schema_element.length == 0)
         	 	 console.error("There is no such schema \"" + this.#used_schema + "\" for the document:");
         	//console.debug( this.handle.givesComponents( Schema, {'name':this.#used_schema}));
         	else
         	this.addSchema(
         	schema_element[0].addStoryElement(this));
         	 
         }

         if(json.hasOwnProperty("config") && typeof json["config"] == 'string')
         {
         	 if (!json["config"])
         	 	 console.warn(json["name"] + " has no config")
         	 else
         	 	 this.#config = JSON.parse(json["config"]);
         }

	});
	
  

  #element = '';
  #used_schema = '';
  #chunk = 'system';
  
	constructor (json, handle, state = ELEMENT.FILLEDDATA){

		super(json, handle, state);
         if(inTest)console.log("loading StoryElement:" + this.name);
		this.#save_json_object(json);

		console.debug(this.#config);
		if(!this.#config)
			{
				console.log("misses config in :" + this.name);
				return;
			}
		
		if("executable" in this.#config)this.#isExecutable = this.#config["executable"];
		
		if(this.#config.hasOwnProperty("replaceElements"))this.#alter = this.#config["replaceElements"];
		
		if(this.#config.hasOwnProperty("set"))this.#idReplace =  this.#config["set"];

		if(this.#config.hasOwnProperty("original"))
			this.#orginalBlockConfig = this.#config["original"];
		
		if(this.#orginalBlockConfig.hasOwnProperty("replaceElements"))
			this.#alter = this.#alter.concat( this.#orginalBlockConfig["replaceElements"]);
		
		if(this.#orginalBlockConfig.hasOwnProperty("set"))
			this.#idReplace = this.#idReplace.concat( this.#orginalBlockConfig["set"]);
		
		//console.debug(this.#alter);g
		if(this.#alter.length + this.#idReplace.length)
			{
				const myschema = this;
				this.handle.addEventListener('ready', (me) =>{ myschema.alterDocument();}, "alterDocument [836]", "calls myschema.alterDocument() for " + this.name);
			}
    }
    
    
    
    alterDocument()
    {
    	const myhandle = this.handle;
    	const me = this;
    	
    	console.info("loading Enums for StoryElement:" + this.name);
     	this.#alter.forEach(  (item)=>{ de.faehub.library.createList(item.bunch, item.statement, me.element_model, item.posInDoc, myhandle);});
    	
    	this.#idReplace.forEach(  (item)=>{ de.faehub.library.setValueInDoc(me.element_model, item.posInDoc,  me[item.source] );});


    	//this.#idReplace.forEach( this.#create_ids.bind(this) );

    }

    refreshModel(newObject){
    	this.#element = newObject.element_model;
    }
  
    /* getters */ 
    get game(){return this.handle.givesComponents( de.faehub.engine, {})[0].game;}
    //get full_name(){return this.#forename + " " + this.#surname;}
    get element_model(){return this.#element ;}
    get used_schema(){return this.#used_schema ;}
    
    // chunk gets it's data from the element_model itself
    get chunk(){
    	    	if(this.element_model.hasOwnProperty("chunk") && typeof this.element_model["chunk"] == 'string')
    	    		return this.element_model["chunk"];
    	    	else
    	    		return this.#chunk;
    	
    	}
    get is_executable(){return this.#isExecutable;}
    get DocumentID(){return this.#used_schema + "." + this.name;}
    get xml(){
    
    	var xmlString = '<?xml version="1.0" encoding="UTF-8" ?><element><name/><description/><element_model/><game_engine/><used_schema/><chunk/><config/></element>';
    	var parser = new DOMParser();
    	var xmlDoc = parser.parseFromString(xmlString, "text/xml"); //important to use "text/xml"
    	
    	xmlDoc.getElementsByTagName("name")[0].appendChild(xmlDoc.createCDATASection( this.name)); // name
    	xmlDoc.getElementsByTagName("description")[0].appendChild(xmlDoc.createCDATASection( this.description)); // name
    	//console.debug(this.element_model, JSON.stringify(this.element_model,  replacer),JSON.stringify(this.element_model));
    	xmlDoc.getElementsByTagName("element_model")[0].appendChild(xmlDoc.createCDATASection( JSON.stringify(this.element_model,  replacer))); // name
    	xmlDoc.getElementsByTagName("game_engine")[0].appendChild(xmlDoc.createCDATASection( this.engine_name)); // name
    	xmlDoc.getElementsByTagName("used_schema")[0].appendChild(xmlDoc.createCDATASection( this.used_schema)); // name
    	xmlDoc.getElementsByTagName("chunk")[0].appendChild(xmlDoc.createCDATASection( this.chunk)); // name
    	xmlDoc.getElementsByTagName("config")[0].appendChild(xmlDoc.createCDATASection( JSON.stringify(this.#config))); // name
console.debug(xmlDoc);
    	return xmlDoc.getElementsByTagName("element")[0];
    	
    }
    
    /**
    *
    * await hier nutzen
    */
    goTo(path,offset=0){

    	//console.debug(path); // tickte im Poll-Rhythmus — flutete das Log
    	
    let completePath = path.split(".");
    let schema = completePath[0];
    let element = completePath[1];
    let curElement = null;
    
    if(this.used_schema != schema || this.name != element)
    {
    	/* TODO check for validation */
    	//console.debug(this.handle.givesComponents(StoryElement, {"used_schema":schema, "name":element}));
    	let arr = this.handle.givesComponents(StoryElement, {"used_schema":schema, "name":element})
    	if(arr.length == 0)throw new Error("used_schema is " + schema + ", name is " + element);
    	
    	curElement = arr[0].element_model;
    	/* find other schema */
    }
    else
    	curElement = this.#element;
    
    
//    console.debug(completePath);
//    	console.debug(path, path.split("root."), curElement);
    if (path.includes("root.")) {
        return de.faehub.library.followPath( 
        	path.split("root.")[1],
        	curElement,
        	offset);
    }
    
    return de.faehub.library.followPath(path, this.#element, offset);}
    
    extractIDs(key = "id"){return de.faehub.library.extractIds(this.#element, key);}

    givesClassByID(id)
    {
    	let parts = id.split(".");
    	let arg;
    	if(parts.length > 1)
    		{
    			arg = {'name':parts[1], 'used_schema':parts[0]}; 
    			return this.handle.givesComponents( StoryElement, arg).pop();
    		}
    	else
    		{
    			arg = {'name':parts[0]}; 
    			return this.handle.givesComponents( Schema, arg).pop();	
    		}
    }
    
    set element_model(model){this.#element = model; this._element_state = ELEMENT.ALTERED;}
    set game(game){this.#game = game;}
    
    hide(){}
    
    addSchema(schema){this.#correspondingSchema = schema;}
    
    clone(){
    	console.debug("Class", this);
    	let arg = { "name" : this.name , "description" :this.description ,
    		"game_engine" : this.engine_name,
    		"element_model" : JSON.stringify(this.element_model ),
    		"used_schema": this.#used_schema,
    		"chunk": this.chunk,
    		"config" : JSON.stringify(this.#config)};
    		//console.debug("Class", this.name);
        let ElementClass = StoryElement.GiveClass(this.#used_schema);

    	let newElement = new ElementClass(arg, this.handle, ELEMENT.NEWDATA);
    	newElement.ready(this.handle);

    return newElement;}

    /*
    *	Builds the renamed successor of this element (element_name is the DB primary key,
    *	so a rename is new row + delete old row). Applies ALL rename pairs to the own
    *	document (id/traverse/element via rewriteNameRefs) and sets elementName.
    *	Marks this element DELETED; save_all() picks both up.
    */
    renameTo(newName, pairs)
    {
    	let model = JSON.parse(JSON.stringify(this.element_model));

    	de.faehub.library.rewriteNameRefs(model, pairs);
    	if("elementName" in model) model.elementName = newName;

    	let arg = { "name" : newName , "description" :this.description ,
    		"game_engine" : this.engine_name,
    		"element_model" : JSON.stringify(model),
    		"used_schema": this.#used_schema,
    		"chunk": this.chunk,
    		"config" : JSON.stringify(this.#config)};
        let ElementClass = StoryElement.GiveClass(this.#used_schema);

    	let newElement = new ElementClass(arg, this.handle, ELEMENT.NEWDATA);
    	this.forDelete();

    return newElement;}

}


/*
ENUM for data Element Class control
*/
const SELECTION = {
	EMPTY : 0,
	SCHEMA : 1,
	ELEMENT : 2
}

/**
 *
 * @author Stefan Wegerhoff
 * @version 1.0
 *
 *	Editor_Handling is meaned as a database like class for handling classes
 */
de.faehub.handle = class Editor_Handling {
  static URI_Call = 'element_model';  // 'element_schema'
  static USER_DATA = 'element_userdata';  // 'element_schema'
  static SCHEMA_CALL = 'element_schema';  // 'element_schema'
  static ELEMENT_CALL = 'element_model';  // 'element_schema'
  static CONTAINER = 'schemata';	
  static ELEMENT = 'schema';
  static XPATH = '//schema';
  static STRUCTUR = [Schema,StoryElement];
  
  /* fires all events for this class */
  _fireEvent = function(name, arg){
  	  		arg.unshift(name);
  	  		/* 'ready' ist sticky: Nachzuegler (spawn/reload nach dem Boot)
  	  		   bekommen es in addEventListener sofort nachgereicht */
  	  		if (name === 'ready') this._readyArgs = arg;
  	  		this._event_listener[name].forEach((element) => {
  	  				//console.debug(this, arg);
			element.apply(this, arg);
  });};


  			
  	_event_listener = {"beforeEditorChange":[],"afterEditorChange":[],"schemaSelected":[],"selected":[],"engineSelected":[], "beforeSave":[], "afterSave":[], "start":[], "init":[], "loaded":[], "ready":[], "done":[]};

    /**
    *	@param eventName	: name of event
    *	@param func			: function, fired on event
    */
    addEventListener(eventName, func, name, info)
    {
    	if (name !== undefined) func.funcName = name;
    	if (info !== undefined) func.info = info;
    	this._event_listener[eventName].push(func);
    	/* ready war schon? Dann sofort feuern — ein nachgeladener Charakter
    	   durchlaeuft so denselben Init-Weg wie ein Boot-Charakter */
    	if (eventName === 'ready' && this._readyArgs)
    		func.apply(this, this._readyArgs);
    }
  	
debugEventListeners() {
    const table = [];
    for (const eventName in this._event_listener) {
        const listeners = this._event_listener[eventName];
        listeners.forEach((func, idx) => {
            table.push({
                Event: eventName,
                Index: idx,
                ListenerName: func.funcName || '(anonymous)',
                Info: func.info || null
            });
        });
    }
    console.table(table);
}

  	activeEvent(name)
  	{
  		let orga = this;
  		this._fireEvent(name,[orga]);
  	}
    
  /*
  	adds gameengine
  */
  addGame(game)
  {
  	  
  	  /*
  	this.#gameEngine = game;
  	
			let cur_element_name = this.#current_element;
			let element_obj = this.#Elements.find((element) => element.name == cur_element_name);
			console.debug(cur_element_name, element_obj.element_model);
  	
  	this.#gameEngine.control_function_manual(element_obj.element_model);
  	*/
  	game.data_handle = this;
  	this.#gameEngine.push(game);
  	
  	console.debug(this.#gameEngine);
  }
  
  clickEngine(){this.#current_engine.run();} //this.#current_engine.control_function_manual(this.#current_element.element_model);
  
  /* TODO mal untersuchen */
	#findObjByID = function(currentValue){ return currentValue.ID == this.ID; }
	
	/*
		TODO untersuchen
		one selection Element
	*/
	#createSelectionElement = function(element_array, type, id)
		{
			var handle = this;
			element_array.sort(function(a, b){a.name.localeCompare(b.name)});

			var selection = document.createElement("select");
				selection.setAttribute("class", "form-select");
				selection.setAttribute("size", "3");
				selection.setAttribute("aria-label", "size 3 select example");
				selection.onchange = function(e)
				{
					handle.refresh_selection_event(type, e.target.value);
				};
		
		element_array.forEach((element) => {
			let testme = document.createElement("option");
			testme.setAttribute("value", element.name);
			testme.appendChild(document.createTextNode(element.name));
			selection.appendChild(testme);
		
		});
	
		document.getElementById(id).appendChild(selection);
		
		return selection;
		}
		

	/* TODO unsersuchen */
	#loaded = {
		/*'system':false,
		'chunk':false,
		'unique':false,
		'schemata':false, */
		 addAttributes: function(attribArray, initialValue = false) {
        for (const key of attribArray) {
            if (!Object.prototype.hasOwnProperty.call(this, key)) {
                this[key] = initialValue;
            }
        }
    },
    pk: function (name){this[name] = true;},
		    // checks all flags
		 allTrue: function() {
        // iteration trought flags
        console.debug("allTrue");
        for (const key in this) {
        	console.debug(key);
            // only own boolean values
            if (Object.prototype.hasOwnProperty.call(this, key) && typeof this[key] === 'boolean') {
                if (this[key] === false) {
                    return false; // returns false if found
                }
            }
        }
        return true; // returns true for nothing found
    },
    allTrueOf: function(keys) {
        for (const key of keys) {
            if (Object.prototype.hasOwnProperty.call(this, key) && typeof this[key] === 'boolean') {
                if (this[key] === false) {
                    return false;
                }
            } else {
                // Falls das Flag nicht existiert oder kein Boolean ist, als "false" werten (je nach gewünschtem Verhalten)
                return false;
            }
        }
        return true;
    }
	};
	
	_registryLoaded = this.#loaded;
	
	#listOverview = [];
	
	// lock opens after one lock. Used for avoiding change fires after insert a new json object
	#lock = {"isLocked":()=>{return (this.state ? !(this.state = false): false);},"lock":()=>{this.state = true;}, "state":false};
	
	/* TODO zuordnen */
	#currentelement = null;
	#gameEngine = [];
	#Schemata = [];
	#Elements = [];
	#initEvent = [];
	#readyEvent = [];
	#fireInitEvent = function(handle) { 
		this.#initEvent.forEach((element) => element.init(handle));
		while (this.#initEvent.length) this.#initEvent.pop().ready(handle);
	}
	#finishedlists = 0;
	#idlist = [];
	
	//new Element
	#new_element = null;
	#selection_id = null;
	#editor_id = null;
	#control_id = null;
	#json_editor = null;
	#schema_field = null;
	#current_engine = false;
	#current_schema = false;
	#current_element = false;
	#current_definition = "";
	#unique_ID = false;
	#chunk_start = false;
	
	#url = "index.php/?i=";
	

	
	constructor (selection_id, editor_id, control_id) 
	{
		/* TODO Noch entfernen */
		this.#selection_id = selection_id;
		this.#editor_id = editor_id;
		this.#control_id = control_id;

		/* TODO nach tests entfernen */
		this.addEventListener('beforeEditorChange', ()=>console.log("beforeEditorChange"), "beforeEditorChange", "A log output");
		this.addEventListener('afterEditorChange', ()=>console.log("afterEditorChange"), "afterEditorChange", "A log output");
		this.addEventListener('schemaSelected', ()=>console.log("schemaSelected"), "schemaSelected", "A log output");
		this.addEventListener('selected', ()=>console.log("selected"), "selected", "A log output");
		this.addEventListener('init', ()=>console.log("init"), "init", "A log output");
		this.addEventListener('loaded', ()=>console.error("loaded"), "loaded", "A log output");
		this.addEventListener('ready', ()=>console.log("ready"), "ready", "A log output");
		this.addEventListener('beforeSave', ()=>console.log("beforeSave"), "beforeSave", "A log output");
		this.addEventListener('afterSave', ()=>console.log("afterSave"), "afterSave", "A log output");
		

		
		this.addEventListener('done', ()=>console.log("done"), "done", "A log output");
		


		  	let orga = this;
		  	let fieldsReady = this.#loaded;
        	
	}
	
	/* TODO verwendung für ein ready event. Das geht bestimmt auch anders über die Events. */ 
	ready()
	{
		//this._fireEvent('ready',[]);
	}
	
    set xml(xml)
    { 

    	var orga = this;
    	this.constructor.STRUCTUR.forEach((clazz) => 
    		{
    			// here is the the part with unification
    			if(this.#unique_ID === false)
    			{
    			var id = xml.evaluate('//unqueID', xml.documentElement, null, XPathResult.ANY_TYPE);
    			var firstOne = id.iterateNext();


    			if(typeof firstOne !== 'undefined' &&
    				firstOne !== null &&
    				firstOne.childNodes.length > 0 && 
    				firstOne.childNodes[0].nodeValue)
    					this.#unique_ID = firstOne.childNodes[0].nodeValue.trim();
    				else
    					this.#unique_ID = "noID";

    				/*
    				*	loads the characters chunk
    				*/
    				
    				id = xml.evaluate('//chunk', xml.documentElement, null, XPathResult.ANY_TYPE);
    				firstOne = id.iterateNext();

    			if(typeof firstOne !== 'undefined' &&
    				firstOne !== null &&
    				firstOne.childNodes.length > 0 && 
    				firstOne.childNodes[0].nodeValue)
    					this.#chunk_start = firstOne.childNodes[0].nodeValue.trim();
    				else
    					this.#chunk_start = "main";


    				
    			}
    				
    			// computes all data
    			var res = xml.evaluate(clazz.XPATH, xml.documentElement, null, XPathResult.ANY_TYPE);
    			let name = "unknown";
    			           	//try {
    			            		var thisNode = res.iterateNext();
  
    			            		while (thisNode) {
    			            			try{
    			            			// find more specific classes
    			            			let schema_json = schemataToJson(thisNode, clazz);
    			            			name = schema_json.name;
    			            			let newClass = null;
    			            			if(inTest)console.debug("schema", schema_json);
    			            			if('used_schema' in schema_json)
    			            				newClass = clazz.GiveClass(schema_json.used_schema);
    			            			else
    			            				newClass = clazz;
    			            			
    			            			//let schema_name = schema_json.used_schema;
    			            			
    			            			orga.story_element = new newClass(schemataToJson(thisNode, clazz), orga);
    			            			} catch (error) {

    			            				
    			            				console.error(error, name + " is garbade, please delete!");

  										}
    			            			thisNode = res.iterateNext();
    			            		}
    			            		
    			            	//}
    			            	//catch (e) {
    			            	//	console.error( 'Error: Document tree modified during iteration ' + e );
    			            	//} 
    			

    		});

    	this.#fireInitEvent(this);
    }
	
    set urlString(url){this.#url = url;}
    
    get chunkStart(){return this.#chunk_start;}
    get uniqueID(){return this.#unique_ID;}
    

    
    
    /*
    *	@param myClass
    *	@param arg
    *	@return array of objects that statify the class and attributes/getters
    */
    givesComponents( myClass, arg)
    {
    		let arr;
			
    		if(myClass === de.faehub.engine)
    			arr = this.#gameEngine;
			
			if(myClass === Schema)
				arr = this.#Schemata;
			
			if(myClass === StoryElement)
				arr = this.#Elements;

//if(arg['used_schema'] == 'Character' ) console.debug('jo', arr);
			//let found = arr.indexOf(this.#findObjByID, obj);
			//let res = arr.filter(de.faehub.library.findObject,arg);
			//console.info("check filter");
			//console.debug("Eingang hat " + arr.length + " Elemente");
			
			
			let res;
			if(myClass === de.faehub.engine)
				// filter doesn't work
				res = arr;
			else
				res = arr.filter(de.faehub.library.findObject,arg);

			//console.debug(de.faehub.library.findObject,arg);
			
			//console.debug("Eingang hat " + res.length + " Elemente");
			if(res.length == 0)
			{	
				
				console.error(arg, " wasn't found", arr);

				//console.error("list", arr.filter(de.faehub.library.findObject,{ used_schema: "Buildings_places" })); //, name: "Apartement"
			}
			
    	return res;
    }
    
    /*
    *	gives back class by ID
    *	uses givesComponents()
    */
    givesClassByID(id)
    {
    	let parts = id.split(".");
    	let arg;
    	if(parts.length > 1)
    		{
    			arg = {'name':parts[1], 'used_schema':parts[0]}; 
    			return this.givesComponents( StoryElement, arg).pop();
    		}
    	else
    		{
    			arg = {'name':parts[0]}; 
    			return this.givesComponents( Schema, arg).pop();	
    		}
    }
    
    /*
    *	@param id : name
    *	@return this
    */
    selectEngine(id){

    	this.#current_engine = this.#gameEngine.find((element) => element.name == id); 
    	this.#current_definition = this.#current_engine.description;
    	this._fireEvent("engineSelected",[this, this.#current_engine, id]);
    	return this;
    }
    
    get engine(){return this.#current_engine;}
    
    selectSchema(id){ 			

			 this.#current_schema = this.#Schemata.find((element) => element.name == id);
			 this.#current_definition = this.#current_schema.description;
			 this.#current_element = false;
			 this._fireEvent("schemaSelected",[this, this.#current_schema, id]);
			 return this;
	}

    get schema(){return this.#current_schema;}
	
    selectStoryElement(id){ 

			this.#current_element = this.#Elements.find((element) => element.name == id);
			this.#current_definition = this.#current_element.description;
			this._fireEvent("selected",[this, this.#current_element, id]);
			return this;
	}
    
    get storyElement(){return this.#current_element;}

	/*
	*	Renames a story element (and optionally its '#'-family):
	*	- family = explicit member enumeration (name prefix oldName + '#'),
	*	  the matcher itself never crosses '#' boundaries
	*	- rewrites references in ALL loaded documents (structure-aware)
	*	- replaces members by NEWDATA successors, marks originals DELETED
	*	save_all() then persists: PATCH for new/altered, DELETE for old rows.
	*	Returns the new stem element, or false on collision/unknown name.
	*/
	renameStoryElement(oldName, newName, includeFamily = false)
	{
		let stem = this.#Elements.find((element) => element.name == oldName);
		if(!stem){ console.error("rename: unknown element", oldName); return false; }

		let members = [stem];
		if(includeFamily)
			members = members.concat(this.#Elements.filter((element) => element.name.startsWith(oldName + '#')));

		let pairs = members.map((element) => ({
			"schema": element.used_schema,
			"oldName": element.name,
			"newName": newName + element.name.substring(oldName.length)
		}));

		let taken = pairs.find((pair) => this.#Elements.find((element) => element.name == pair.newName));
		if(taken){ console.error("rename: name already taken", taken.newName); return false; }

		// cross-document references (documents that are not renamed themselves)
		this.#Elements.forEach((element) => {
			if(members.includes(element)) return;
			let count = de.faehub.library.rewriteNameRefs(element.element_model, pairs);
			if(count)
				element.element_model = element.element_model; // touch setter -> ALTERED
		});

		let successors = members.map((element) => {
			let pair = pairs.find((p) => p.oldName == element.name);
			return element.renameTo(pair.newName, pairs);
		});

		successors.forEach((element) => { this.story_element = element; });

		this.#current_element = successors[0];

		return successors[0];
	}

	printDescription(elementid)
	{ 
		
		const el = document.getElementById(elementid);
		if(el.firstChild)el.firstChild.remove();
		el.appendChild(document.createTextNode(this.#current_definition));
		return this;
	}
	
	remove(object)
	{
		
	//	var index = this.#Employees.indexOf(object);
	//	console.debug(this.#Employees.splice(index, 1));
	//	this.event();
	}
	
	redrawEditor(displayid, editorid)
	{
			var handle = this;
			if(this.#json_editor != null) this.#json_editor.destroy();
			
			let name = this.#current_schema.name;
			
			let myconfig = this.#current_schema.schema_editor_structure;
				myconfig["iconlib"] = "fontawesome5";
				myconfig["theme"] = 'bootstrap5';
				myconfig["template"] = 'handlebars';
				
			
			
			let editor  = new JSONEditor(document.getElementById(editorid),myconfig);
			editor.on('ready',() => {
					editor.validate();
				let schemaName = editor.getEditor("root.schemaName");
				if(schemaName)
				{
					schemaName.setValue(name);
					//schemaName.disable();
					
					
				}

  // Now the api methods will be available
 // this.getEditor("root.schemaName").value = "jhasdf";
  //editor.getEditor("root.elementName").setValue("testme");
   // --> console.debug( editor.schema.definitions.Monster.properties.type.enum = ["test"]); //.getValue() //"#/definitions/Monster"
  //  console.debug(editor.getEditor("root.Place.typeOfMonster").original_schema);
});
			
			editor.on('change',function(e)
				{
					// no element selected yet (fresh schema) — keep going so tempJsonObject gets filled
					let elementName = (handle.storyElement ? handle.storyElement.name : "");

					if(editor.getEditor("root.elementName") != undefined)
					{
						editor.getEditor("root.elementName").setValue(elementName);
						editor.getEditor("root.schemaName").disable();
						editor.getEditor("root.elementName").disable();
					}
					
					
					
					handle.setValue(editor.getValue());  
				});			
			
			this.#json_editor = editor;

			//this.#json_editor.getEditor("root.elementName").setValue("test");
			//console.debug(this.#json_editor.getEditor("root"));
			//console.debug(this.#json_editor);
			

			

			

			


			
			
	/*		
			const watcherCallback = function (path) {
  console.log(`field with path: [${path}] changed to [${JSON.stringify(this.getEditor(path).getValue())}]`);
  // Do something
}
for (let key in edit.editors) {
	  	  console.debug(key);
  if (edit.editors.hasOwnProperty(key) && key !== 'root') {

    edit.watch(key, watcherCallback.bind(edit, key));
  }
}			
		*/	
			
			return this;
	}
	
	updateEditor()
	{

		this.#lock.lock();

		if((this.#json_editor.schema.definitions != undefined)
			&& (this.#json_editor.schema.definitions.traversing != undefined)) //   && this.#json_editor.schema.definitions.traversing...this.#current_element.extractIDs()
			this.#json_editor.schema.definitions.traversing.enum = this.#current_element.extractIDs();
		this.#json_editor.setValue(this.#current_element.element_model);
		console.debug(this.#current_engine);
		return this;
	}
	
	
	
	
	// TODO divide json editor and this class 
	setValue(value)
	{

	if(!this.#lock.isLocked())
	{
		console.debug(this.#current_element);
		if(this.#current_element)
		{
			//let model = this.#Elements.find((element) => element.name == this.#current_element);
			console.error(value);
			this._fireEvent("beforeEditorChange",[this, this.#current_element, value]);
			this.#current_element.element_model = value;
			this._fireEvent("afterEditorChange",[this, this.#current_element, value]);
			
		}
		else
		{
			this.schema.tempJsonObject = value;
			console.error("No model declared");
		}
			
			//model
	}
			
		}
		
		set story_element (obj )
		{
			
			let arr;
			
			
			if(obj instanceof Schema)
				arr = this.#Schemata;
			
			if(obj instanceof StoryElement)
				arr = this.#Elements;
			/*
			if(obj instanceof Human)
				arr = this.#Humans;
			*/
			//let found = arr.indexOf(this.#findObjByID, obj);
			//if()
			//if(found == -1)
			
			  const existingObject = arr.find(myobj => myobj.name === obj.name);

			  if (!existingObject) {
			  	  arr.push(obj);
			  	  this.#initEvent.push(obj);
			  }
			  else
			  {
			  	  
			  	  //console.log("Hier kommen die beiden Elemente an");
			  	  //console.debug(existingObject,obj);
				existingObject.refreshModel(obj);
				//console.debug(existingObject);
			  }
					//else
				//arr[found] = obj;


		}
	
		set current_selection(selected_element)
		{
			this.#currentelement = selected_element;
		}
				
		init()
		{
/*
			console.debug("init called");
			
			let orga = this;
		  	let fieldsReady = this.#loaded;
		

        	

  	  		$(document).ready(function () {
        	var request = ($.ajax({
            type: "POST",
            url: "index.php/?i=" + StoryElement.URI_Call,
            cache: false,
            data: { chunk: "main" },
            dataType: "xml",
            success: function(xml) { 	console.debug('chunk', xml);
            							orga.xml = xml;
            							fieldsReady['chunk'] = true;
            							
            							if(fieldsReady.allTrue())
            								orga._fireEvent('loaded',[orga]); //

            }, 
            error: function (request, error) {
            	console.error("AJAX Call Error: " + error);
        
        console.debug(request); //console.log(editor.getValue());
    }
        }));
        	}); */

        	
		}
		
		loaded()
		{

			
			/*
			*	Step 1: Userdata and schemata loaded 
			*/
			
			
			/*
			*	Step 2: specific chunk loaded
			*/
/*
			//this._fireEvent('init',[this]);
			this.#loaded['fields'] = true;
			if(this.#loaded.allTrue())
			{
				this.addEventListener('ready', (me) =>{orga.done();});
				this._fireEvent('ready',[orga]);
			}
			
			
					this.addEventListener('ready', (me) =>{
				console.log("test");
				orga._event_listener['ready'].unshift((me) =>{console.log("done");});
		}); */
			
		}
		
		done(){
			console.debug("i am in done");
			this.debugEventListeners();
			//const orga = this;
			//this._fireEvent('done',[orga]);
		}
		
		reload(name = false)
		{
				console.debug("reload");
				//StoryElement
			//if(this.#loaded['data'])
			//this.#loaded['data'] && this.#loaded['data']
			if(name)
				this.call_request(StoryElement, name);
			else
				this.call_request(StoryElement);
			//this.call_request(Human);
			//this.call_request(Employee);
		}
	
	  	call_request(call_class, name = false)
  	  	{

  	  		var clazz = call_class;
  	  		var orga = this;
  	  		var myurl = this.#url;
  	  		let urlParam = "";

  	  		if(name)
  	  			urlParam = "element_single&model=" + encodeURIComponent(name); /* gezieltes Nachladen (spawn/reload) */
  	  		else
  	  			urlParam = "element_model";

  	  		console.debug("first call", urlParam)

  	  		$(document).ready(function () {
        	var request = ($.ajax({
            type: "GET",
            url: myurl + urlParam,
            cache: false,
            dataType: "xml",
            success: function(xml) {orga.xml = xml; }, 
            error: function (request, error) {
        console.error("AJAX Call Error: " + error);
        
        console.debug(request);
    }
        }));
        	});
}

	save_all()
	{
		this._fireEvent("beforeSave",[this]);
		let element_collection = this.#Elements.filter((element) => element.element_State == ELEMENT.NEWDATA ||element.element_State == ELEMENT.ALTERED );
		let delete_collection = this.#Elements.filter((element) => element.element_State == ELEMENT.DELETED );
console.debug(element_collection);
// docu.createCDATASection("Some <CDATA> data & then some");

var xmlString = '<?xml version="1.0" encoding="UTF-8" ?><response></response>';
var parser = new DOMParser();
var xmlDoc = parser.parseFromString(xmlString, "text/xml"); //important to use "text/xml"

var node = xmlDoc.createElement("elements");

	element_collection.forEach((model) => {
			node.appendChild( model.xml );
  	});

  	xmlDoc.getElementsByTagName("response")[0].appendChild( node );;

	if(delete_collection.length)
	{
		var delDoc = parser.parseFromString(xmlString, "text/xml");
		var delNode = delDoc.createElement("elements");

		delete_collection.forEach((model) => {
				delNode.appendChild( model.xml );
		});

		delDoc.getElementsByTagName("response")[0].appendChild( delNode );

		this.save(delDoc, 'element_model', false, "DELETE", () => {
			this.#Elements = this.#Elements.filter((element) => element.element_State != ELEMENT.DELETED);
		});
	}


/*
var xmlString2 = "<branch></branch>";
var parser2 = new DOMParser();
var xmlDoc2 = parser.parseFromString(xmlString2, "text/xml"); //important to use "text/xml"


var node = xmlDoc2.createElement("heyHowuppp");
var elements = xmlDoc.getElementsByTagName("root");
elements[0].appendChild(xmlDoc2.getRootNode());
*/

this.save(xmlDoc, 'element_schema', false, "PATCH", () => {
		element_collection.forEach((model) => { model._element_state = ELEMENT.FILLEDDATA; });
	});
//var serializer = new XMLSerializer();
//var xmlString = serializer.serializeToString(xmlDoc);

//console.debug(xmlString);


	}

		save(obj, nameOfCall,  avoidEvent = false, myType = "PATCH", onSuccess = null)
		{
			var serializer = new XMLSerializer();

			
			var clazz = obj.constructor;
			var myobj = (obj.prev == null ? obj : obj.prev );
  	  		var orga = this;
  	  		var myurl = this.#url;
  	  		console.log("das wird an den Server gesendet");
  	  		console.debug(obj);
  	  		console.debug("save", myobj, myobj.json_object, this.#url + nameOfCall, myType); // "index.php/?i="
  	  		
  	  		$(document).ready(function () {
        	var request = ($.ajax({
        	contentType: 'text/xml',
            type: myType,
            url: myurl +  nameOfCall, //clazz.URI_Call,
            data: serializer.serializeToString(obj),
            cache: false,
            dataType: "xml",
            success: function(json, textStatus, request) {
            	console.log("Saved");
            	if(onSuccess) onSuccess(json);
            	orga._fireEvent("afterSave",[this]);


            },
            error: function (request, error, errorThrown) {
        console.error("AJAX Call Error [" + myType + " " + myurl + nameOfCall + "]: " + error + (errorThrown ? " — " + errorThrown : ""));
        console.error("Response body:", request.responseText);
        console.debug(request);
    }
        }));
        	});
			

		}
}
