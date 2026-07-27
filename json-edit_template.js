			JSONEditor.defaults.callbacks.template = {
				"callbackFunction": (jseditor,e) => {
					return e.fname + " " + e.lname + " it works ";
				},
				"mySchemaName": (jseditor,e) => {
					return handle.schema.name;
				},
				"myElementName": (jseditor,e) => {
					console.debug(handle.storyElement);
					if(handle.storyElement)
						return handle.storyElement.name;
					else
						return "name missing";
				},
				"uniquePlaceID": (jseditor,e) => {					
					return  e.schema + "." + e.element + "." + jseditor.path; // + template": "mySchemaName"
				},
				"myPlacesID": (jseditor,e) => {

					let id = "";
					
					let myenum = de.faehub.library.followPath("schema.definitions.traversing", editor);
					
					console.debug(myenum);
					
					if((e.ename != undefined))
					{
						id =  e.sname + "." + e.ename + "." + jseditor.formname;
						editor.schema.definitions.traversing.enum.push(id);
					}
					//console.debug(editor.schema.definitions.traversing.enum);
					
						
					
						return id;
				},
				"myIDList": (jseditor,e) => {
					//console.debug(e.myid);
						return ["test"];
				}
				
			};
