class FH_Editor extends de.faehub.handle {
	#selectElements = [];
	#handle;
	#count = 1;
	#loaded = this._registryLoaded;
	// Two versions 
	// editor version -> json-edit_structure
	// playable version renjs_structure.js
//TODO make one
	constructor(urlPoint = 'index.php/?i=')
	{

	
		console.info('Running FH_EDITOR on editor version');


		//this.#handle = new de.faehub.handle('selector_holder', 'editor_holder', 'submit');
		super('selector_holder', 'editor_holder', 'submit');
		this.urlString = urlPoint;
		console.debug(urlPoint);
		this.#loaded.addAttributes(['storyelements', 'unique','schemata']);
		
		this.#handle = this; // new de.faehub.handle('selector_holder', 'editor_holder', 'submit');
		let fh_editor = this;
		//this.#handle.addEventListener('init', function(){ fh_editor.init(); } );
		//this.#handle.addEventListener('loaded', function(){ fh_editor.loaded(); } ); 
		//this.#handle.addEventListener('ready', function(){ fh_editor.ready(); } );
		
			let orga = this;
		  	let fieldsReady = this.#loaded;
		
		let handleMe = this.#handle;
		var needsToBeSaved = false; 
	
  		de.faehub.library.stdPostSettings.url = urlPoint;
		
  		// gets GET
  		let get_settings = { ...de.faehub.library.stdPostSettings };
  		
  		get_settings.method = "GET"		

  		
  		// gets url and context
  		let user_data_setting = { ...get_settings };
  		user_data_setting.url += orga.constructor.USER_DATA;
  		user_data_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'unique', 'pass' : ['unique','schemata'], 'event': 'init' };
  		
  		let schema_setting = { ...get_settings };
  		schema_setting.url += orga.constructor.SCHEMA_CALL;
  		schema_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'schemata', 'pass' : ['unique','schemata'], 'event': 'init' };
  		

  		// gets url and context
  		let chunk_setting = { ...de.faehub.library.stdPostSettings };
  		chunk_setting.url += StoryElement.URI_Call;
  		chunk_setting.data = {  };
  		chunk_setting.context = {'orga' : this, 'fieldsReady' : this.#loaded, 'field' : 'storyelements', 'pass' : ['storyelements'], 'event': 'loaded' };


		
		de.faehub.library.apiRequest(user_data_setting);
  		de.faehub.library.apiRequest(schema_setting);
		
		
  		this.addEventListener('init', () =>{de.faehub.library.apiRequest(chunk_setting);}, "chunk", "calls for chunk");
  		
  		this.addEventListener('init', () =>{orga.init();}, "init()", "calls init()");
		this.addEventListener('loaded', () =>{orga.loaded();}, "loaded()", "calls loaded()");
		this.addEventListener('loaded', () =>{orga._fireEvent('ready',[orga]);}, "_fires(ready)", "fires ready event");	
  		
		this.#handle.addEventListener('ready', (eventname, handle)=>{
				console.log('ready');
				

						
				
						let list = handle.givesComponents(de.faehub.engine, {});
						//console.debug(list);
				
						$("select.fh-editor-engine-selection").each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						});
					
					
					
					
						$("select.fh-editor-engine-selection")
						.prop("selectedIndex", 0)
						.change();
						});
		

		this.#handle.addEventListener('ready', (eventname, handle)=>{
						
				
				$("button.fh-editor-save-story-element-button")
				.prop("disabled",true)
				.text("kein Storyelement zum Speichern")
				.removeClass( "btn-primary" )
				.addClass( "btn-outline-dark" );

				$("button.fh-editor-instance-button")
				.prop("disabled",true)
				.off("click")
				.on("click",function(){
						let res = $("input.fh-editor-instance-name").val();
						let schema = handle.schema;

						if(res)
						{


							if("cloneStoryElement" in schema)
							{
								let newElement = schema.cloneStoryElement(handle.storyElement.name + '#' + res, handle.storyElement, true);
								fh_editor.refreshElementSelection(newElement.name);
							}
						}
						else
							alert("Bitte noch die Instanz eintragen");

						});

				$("button.fh-editor-rename-button")
				.prop("disabled",true)
				.off("click")
				.on("click",function(){
						let res = $("input.fh-editor-rename-name").val();
						let family = $("input.fh-editor-rename-family").prop("checked");

						if(!res)
						{
							alert("Bitte noch den neuen Namen eintragen");
							return;
						}
						if(!handle.storyElement)
							return;

						let renamed = handle.renameStoryElement(handle.storyElement.name, res, family);
						if(renamed)
						{
							handle.save_all();
							fh_editor.refreshElementSelection(renamed.name);
						}
						else
							alert("Umbenennen fehlgeschlagen — Name schon vergeben? " + res);

						});

				$("input.fh-editor-element-filter")
				.off("input")
				.on("input",function(){
						fh_editor.refreshElementSelection();
						});

						});
		
		/*
		wuhu
		*/
		this.#handle.addEventListener('schemaSelected', (eventname, handle, obj, name)=>{
						
				
				$("button.fh-editor-save-story-element-button")
				.prop("disabled",false)
				.text( "Erstelle ein neues Storyelement zum Schema " + name)
				.removeClass( "btn-outline-dark" )
				.addClass( "btn-primary" )
				.off("click")
				.on("click",function(){
						let res = prompt("Neues Geschichtsobjekt", "Geschichtseditor");
						if(res)
						{
							handle.schema.createStoryElement(res);
							fh_editor.refreshElementSelection(res);
						}

						});

						});

		this.#handle.addEventListener('selected', (eventname, handle, obj, name)=>{

				let unsaved = needsToBeSaved
					|| (obj && (obj.element_State == ELEMENT.NEWDATA || obj.element_State == ELEMENT.ALTERED));

				if(unsaved)
					$("button.fh-editor-save-story-element-button")
					.prop("disabled",false)
					.text( "es gibt ungesicherte Daten")
					.removeClass( "btn-outline-dark" )
					.addClass( "btn-primary" )
					.off('click')
					.on("click",function(){ handle.save_all(); });
				else
				{
					$("button.fh-editor-save-story-element-button")
					.prop("disabled",true)
					.text( name + " ist ausgewählt und aktuell")
					.removeClass( "btn-primary" )
					.addClass( "btn-outline-dark" )
					.off('click');

					$("button.fh-editor-instance-button")
					.prop("disabled",false);
				}

				$("button.fh-editor-rename-button")
				.prop("disabled", !obj);
		});
		
		this.#handle.addEventListener('afterEditorChange', (eventname, handle, obj, name)=>{

				 needsToBeSaved = true;
				$("button.fh-editor-save-story-element-button")
				.prop("disabled",false)
				.text(obj.name + " speichern?")
				.removeClass( "btn-outline-dark" )
				.addClass( "btn-primary" )
				.off("click")
				.on("click",function()
					{
						handle.save_all();
					});

		});

		// afterSave fires only on server success — reset dirty flag + button here,
		// so a failed save keeps the button clickable
		this.#handle.addEventListener('afterSave', ()=>{

				needsToBeSaved = false;
				$("button.fh-editor-save-story-element-button")
				.prop("disabled",true)
				.text("kein Storyelement zum Speichern")
				.removeClass( "btn-primary" )
				.addClass( "btn-outline-dark" )
				.off("click");

		}, "resetSaveButton", "resets dirty flag and save button after successful save");


			this.#handle.addEventListener('engineSelected', function(event, handle){
		
			
			// for all playable elements
				let list = handle.givesComponents(StoryElement, {'engine_name':handle.engine.name, 'is_executable': true});
						console.debug(list);
	
						$("select.fh-editor-executable-selection").each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						})
						.off("click")
						.on("click",function(){
								console.log(this.value);
								console.log("preferd one");
								let story = $('#story');
								story.height(0.6 * story.width());
								//console.debug($('#story').width());
								// creates an event but selected was never used
								handle.selectStoryElement(this.value)
								.clickEngine();


						});
				
			
			});
			/*
			
			
			
				this.#handle.addEventListener('ready', ()=>{
						
				
				$("button.fh-editor-save-story-element-button")
				.prop("disabled",true)
				.text("kein Storyelement zum Speichern")
				.removeClass( "btn-primary" )
				.addClass( "btn-outline-dark" );
				
						});	
		
		*/
		
		
	}
	
	init()
	{
		console.log('init');
		let mydisplay = this;
		let handle = this.#handle;
		let connect = function(){console.debug(mydisplay, this);}
		let save_button = $("button.fh-editor-save-story-element-button");
		//let new_button = $("button.fh-editor-new-button");
		let first_selection_element_editor = $("select.fh-editor-engine-selection");
		let second_selection_element_editor = $("select.fh-editor-schema-selection");
		let third_selection_element_editor = $("select.fh-editor-story-element-selection");
		
		

		
		//
		if(first_selection_element_editor.length > 0)
			
			/* gives first selection element a list of engines */
			first_selection_element_editor.on("change",function(){

				let list = handle.givesComponents(Schema, {'engine_name':this.value});

				second_selection_element_editor.each(function(){
							de.faehub.library.componentsToOptions2(list, this) ;

						});

				
				handle.selectEngine(this.value);
				//.printDescription('display_holder');

			});
		
			if(second_selection_element_editor.length > 0)
				/* gives second element a list of schemata */
			second_selection_element_editor.on("change",function(){

				handle.selectSchema(this.value)
				.redrawEditor('display_holder', 'editor_holder'); // build a tool here to remove this function out of  the handle class
				//.printDescription('display_holder');

				mydisplay.refreshElementSelection();

			});
			
			if(third_selection_element_editor.length > 0)
			third_selection_element_editor.on("change",function(){
				
					handle.selectStoryElement(this.value)
					.updateEditor(); //build a tool here for removing this function out of the handle class
					//.printDescription('display_holder');
					



			});
					//but.onclick = function(e){handle.save_all();};
			
		//connect();
		//save_button.on('click', function(){console.debug(mydisplay, this);});

		//	<select class="form-select form-select-lg mb-3" id="first-el" onchange="de.faehub.library.componentsToOptions(editor.givesComponents(Schema, {'engine_name':this.value}), 'second-el'); editor.selectEngine(this.value).printDescription('display_holder');console.log(this.value);" aria-label="size 3 select example"></select>

		
		//var myeditor = this;
		
		
		//this.addEventListener('init', ()=>{$(".fh-editor-save-button").prop("disabled",true);} );
		
	}
	
	loaded()
	{
				this.#handle.addGame(new STN($( "#story" )[ 0 ]));
	}

	/*
	*	Refills the story-element dropdown from the handle (after create/clone/rename
	*	or filter input) and optionally selects + shows the given element.
	*	The filter field narrows by name prefix; a trailing '#' is already the
	*	family idiom of findObject, plain text works as prefix here too.
	*/
	refreshElementSelection(selectName = false)
	{
		let handle = this.#handle;
		if(!handle.schema) return this;

		let list = handle.givesComponents(StoryElement, {'used_schema': handle.schema.name})
			.filter((element) => element.element_State != ELEMENT.DELETED);

		let filterVal = $("input.fh-editor-element-filter").val();
		if(filterVal)
			list = list.filter((element) => element.name == filterVal || element.name.startsWith(filterVal));

		$("select.fh-editor-story-element-selection").each(function(){
					de.faehub.library.componentsToOptions2(list, this) ;

				});

		if(selectName)
		{
			$("select.fh-editor-story-element-selection").val(selectName);
			handle.selectStoryElement(selectName)
			.updateEditor();
		}
		return this;
	}
	
	ready()
	{
	
	
	}
	
	
	eventFirstSelection(){console.debug("alles test");}
	
	set handle(handle)
	{
		this.#handle = handle;
	
	}
	
	get handle(){ return this.#handle;}
	
	
}



